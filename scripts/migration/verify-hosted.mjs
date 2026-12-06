// Explicit hosted verification. Uses real Auth/RLS and a separate loopback API;
// never loads .env.local, changes schema, or activates the application backend.
import {createClient} from '@supabase/supabase-js';
import {createSupabaseBackend} from '../../server/supabase-api.mjs';
import {assertPublishableKey,assertServerKey} from '../../server/supabase-config.mjs';
import {verifyPublic} from './verify-public.mjs';
import {migrate,loadLegacy,canonical} from './supabase.mjs';
import http from 'node:http';
import {once} from 'node:events';
import {createHash,randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';

const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const requireCheck=(value,label)=>{if(!value){const error=new Error(label);error.verificationLabel=label;throw error;}};
const good=(result,label)=>{requireCheck(!result.error,label);return result.data;};
async function paged(db,table){const all=[];for(let offset=0;;offset+=1000){const batch=good(await db.from(table).select('*').order('id').range(offset,offset+999),'Read authorized '+table);all.push(...batch);if(batch.length<1000)return all;}}

export async function verifyIntegrity(db,directory='.memoir-data'){
 const local=loadLegacy(directory),remote={projects:await paged(db,'projects'),reflections:await paged(db,'reflections'),attachments:await paged(db,'attachments')};
 for(const entry of local.entries){
  const found=remote[entry.kind==='reflection'?'reflections':'projects'].find(r=>r.id===entry.id);
  for(const field of ['chapter','kind','position','draft','published','revision'])requireCheck(JSON.stringify(canonical(found?.[field]))===JSON.stringify(canonical(entry[field])),'Imported entry fields match local source');
  requireCheck(Date.parse(found.updated)===Date.parse(entry.updated),'Imported entry update timestamp matches local source');
 }
 for(const file of local.media){
  const found=remote.attachments.find(r=>r.id===file.id);
  requireCheck(found&&found.bytes===file.bytes&&found.width===file.width&&found.height===file.height&&found.storage_path===file.id+'.webp'&&found.mime==='image/webp','Imported attachment metadata matches local source');
  const blob=good(await db.storage.from('memoir-private').download(found.storage_path),'Download imported private attachment for integrity check');
  requireCheck(digest(Buffer.from(await blob.arrayBuffer()))===digest(fs.readFileSync(path.join(directory,'uploads',file.id+'.webp'))),'Imported attachment SHA-256 matches local source');
 }
 return {entries:local.entries.length,files:local.media.length,extraHostedEntries:remote.projects.length+remote.reflections.length-local.entries.length};
}

export async function verifyHosted({importData=false,storageProbe=false}={}){
 const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_RATE_LIMIT_KEY:rateKey,SUPABASE_RATE_LIMIT_SECRET:rateSecret,SUPABASE_TEST_EMAIL:email,SUPABASE_TEST_PASSWORD:password,SUPABASE_TEST_ADMIN_ID:expected}=process.env;
 requireCheck(url==='https://vwmbdsbkeepchgcqlyud.supabase.co','Expected MEMOIR hosted project');
 requireCheck(email&&password&&expected==='a94bd7a9-d84e-47ac-b868-d06fda705e1b','Private administrator verification inputs required');
 assertPublishableKey(key);assertServerKey(rateKey);requireCheck(rateSecret?.length>=32,'Server HMAC secret configured');
 const beforeFile='artifacts/hosted-verification-local-data-before.json';
 requireCheck(fs.existsSync(beforeFile),'Local data preservation baseline required');
 const before=JSON.parse(fs.readFileSync(beforeFile,'utf8'));
 function localIntact(){for(const file of before.files)requireCheck(fs.existsSync(file.path)&&digest(fs.readFileSync(file.path))===file.sha256,'Existing local database, upload and backup bytes unchanged');}
 localIntact();
 const report={started:new Date().toISOString(),public:await verifyPublic({url,key}),passed:[],complete:false,activated:false};
 const pass=label=>report.passed.push(label);
 const anon=createClient(url,key,options),admin=createClient(url,key,options),cleanupIds={projects:[],reflections:[],attachments:[],objects:[]};
 let origin,server,cookie='',csrf='',backend;
 async function call(route,{method='GET',data,body,type,authenticated=true,originOverride}={}){
  const response=await fetch(origin+route,{method,redirect:'manual',headers:{...(authenticated&&cookie?{Cookie:cookie}:{}),...(method!=='GET'?{Origin:originOverride||origin,'X-CSRF-Token':csrf}:{}),...(data?{'Content-Type':'application/json'}:type?{'Content-Type':type}:{})},body:data?JSON.stringify(data):body,signal:AbortSignal.timeout(30000)});
  let value;try{value=await response.json();}catch{}
  requireCheck(!JSON.stringify(value||{}).includes(rateKey),'Server key never returned in API responses');
  return {status:response.status,value,response};
 }
 try{
  // The real server implementation uses its isolated secret-key budget client.
  backend=createSupabaseBackend({url,key,rateLimitKey:rateKey,rateSecret,origin:()=>origin,production:false});
  server=http.createServer(async(req,res)=>{if(!await backend.handle(req,res))res.writeHead(404).end();});server.listen(0,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
  requireCheck((await call('/api/admin/content',{authenticated:false})).status===401,'Unauthenticated admin API denied');
  requireCheck((await call('/api/admin/login',{method:'POST',data:{email,password},originOverride:'https://invalid.example'})).status===403,'Cross-origin login denied');
  const login=await call('/api/admin/login',{method:'POST',data:{email,password}});requireCheck(login.status===200&&login.value.backend==='supabase','Real server administrator login with trusted budget RPC');
  const cookies=login.response.headers.getSetCookie();requireCheck(cookies.length===3&&cookies.every(c=>c.includes('HttpOnly')&&c.includes('SameSite=Strict')),'Private administrator session cookies');
  cookie=cookies.map(c=>c.split(';')[0]).join('; ');csrf=login.value.csrf;
  requireCheck((await call('/api/admin/session')).status===200,'Real authenticated API session');
  pass('Real server login, budget RPC, cookies, unauthenticated rejection and origin rejection');
  const auth=good(await admin.auth.signInWithPassword({email,password}),'Real administrator Auth sign-in');
  requireCheck(auth.user.id===expected,'Confirmed Auth UUID matches expected administrator');
  requireCheck(good(await admin.rpc('is_memoir_admin'),'Authorized admin predicate')===true,'Active administrator session authorized');
  requireCheck((await admin.rpc('consume_login_budget',{p_key:'invalid-verification-key'})).error?.code==='42501','Even administrator JWT denied direct budget RPC');
  pass('Expected administrator UUID authorized; direct budget RPC denied to authenticated admin');
  if(storageProbe){
   const deniedId=randomBytes(16).toString('hex');cleanupIds.projects.push(deniedId);
   const denied=await anon.from('projects').insert({id:deniedId,chapter:'year-1',kind:'project',position:999999,draft:{title:'Temporary security verification'}});
   requireCheck(denied.error?.code==='42501','Anonymous project write rejected');
   const png=await sharp({create:{width:16,height:16,channels:3,background:'#e27657'}}).png().toBuffer();
   const upload=await call('/api/admin/media',{method:'POST',body:png,type:'image/png'});requireCheck(upload.status===201,'Authorized real image upload');
   cleanupIds.attachments.push(upload.value.id);
   const attachment=good(await admin.from('attachments').select('*').eq('id',upload.value.id).single(),'Read private uploaded attachment');cleanupIds.objects.push(attachment.storage_path);
   const signed=await admin.storage.from('memoir-private').createSignedUrl(attachment.storage_path,60);good(signed,'Administrator private Storage signing');
   requireCheck((await fetch(signed.data.signedUrl,{signal:AbortSignal.timeout(15000)})).ok,'Administrator signed file download');
   requireCheck((await anon.storage.from('memoir-private').createSignedUrl(attachment.storage_path,60)).error,'Anonymous private Storage signing denied');
   requireCheck((await call('/media/'+upload.value.id,{authenticated:false})).status===404,'Anonymous private media API denied');
   const deniedPath=randomBytes(16).toString('hex')+'.webp';cleanupIds.objects.push(deniedPath);
   const webp=await sharp(png).webp().toBuffer();requireCheck((await anon.storage.from('memoir-private').upload(deniedPath,webp,{contentType:'image/webp'})).error,'Anonymous Storage upload rejected');
   const created=await call('/api/admin/content',{method:'POST',data:{chapter:'year-1',kind:'project',data:{title:'Temporary hosted verification (not published)',images:[attachment.id]}}});requireCheck(created.status===201,'Administrator draft project creation');cleanupIds.projects.push(created.value.id);
   const hidden=good(await anon.from('projects').select('id').eq('id',created.value.id),'Anonymous draft visibility query');requireCheck(hidden.length===0,'Created draft hidden from visitors');
   const updated=await call('/api/admin/content/'+created.value.id,{method:'PUT',data:{revision:1,data:{title:'Temporary hosted verification updated',images:[attachment.id]}}});requireCheck(updated.status===200,'Administrator draft update');
   // Remove fixtures before comparing/importing the owner's actual records.
   for(const id of cleanupIds.projects)good(await admin.from('projects').delete().eq('id',id),'Remove temporary project fixture');cleanupIds.projects=[];
   requireCheck((await call('/api/admin/media/'+attachment.id,{method:'DELETE'})).status===200,'Administrator uploaded file deletion');cleanupIds.attachments=[];cleanupIds.objects=cleanupIds.objects.filter(p=>p!==attachment.storage_path);
   pass('Live draft write/read/update/delete, anonymous writes denied, real private upload/sign/download/delete and anonymous Storage rejection');
  }
  if(importData){
   // Import under this already-verified administrator JWT, not a privileged key.
   const imported=await migrate({apply:true,url,key,clientFactory:(u,k,o)=>createClient(u,k,{...o,global:{headers:{Authorization:'Bearer '+auth.session.access_token}}})});
   report.import={entries:imported.entries,files:imported.files,verified:imported.mode==='verified'};pass('Verified data import using administrator JWT and RLS; original source retained');
  }
  report.integrity=await verifyIntegrity(admin);pass('All local entry snapshots, relationships, order, revisions, metadata and file SHA-256 verified against hosted storage');
  requireCheck((await call('/api/content',{authenticated:false})).status===200,'Real public content API after import');
  if(cleanupIds.objects.length){good(await admin.storage.from('memoir-private').remove(cleanupIds.objects),'Clean temporary Storage probe paths');cleanupIds.objects=[];}
  requireCheck((await call('/api/admin/logout',{method:'POST'})).status===200,'Real server logout');
  const replayedSession=await call('/api/admin/session');
  requireCheck([401,403].includes(replayedSession.status),'Replayed logged-out server cookies rejected');cookie='';
  const jwt=auth.session.access_token;good(await admin.auth.signOut({scope:'local'}),'Revoke direct Auth test session');
  const replay=createClient(url,key,{...options,global:{headers:{Authorization:'Bearer '+jwt}}});requireCheck(good(await replay.rpc('is_memoir_admin'),'Revoked JWT authorization check')===false,'Revoked Auth JWT denied administrator authorization');
  pass('Server logout and revoked Auth JWT denied');localIntact();pass('All '+before.files.length+' existing local data and backup files byte-identical');
  report.complete=storageProbe;report.finished=new Date().toISOString();
  report.limitations=['No separate valid non-admin account supplied; unauthorized signed-in users are covered by local PostgreSQL RLS tests, not a second live account.','No hosted DDL, migration-history change, Vercel deployment, or automatic backend activation.'];
  return report;
 }finally{
  let cleanupFailed=false;
  for(const table of ['projects','reflections','attachments'])for(const id of cleanupIds[table])try{if((await admin.from(table).delete().eq('id',id)).error)cleanupFailed=true;}catch{cleanupFailed=true;}
  if(cleanupIds.objects.length)try{if((await admin.storage.from('memoir-private').remove(cleanupIds.objects)).error)cleanupFailed=true;}catch{cleanupFailed=true;}
  if(cookie)try{await call('/api/admin/logout',{method:'POST'});}catch{cleanupFailed=true;}
  try{await admin.auth.signOut({scope:'local'});}catch{cleanupFailed=true;}
  if(server)await new Promise(resolve=>server.close(resolve));backend?.close();localIntact();
  requireCheck(!cleanupFailed,'Temporary hosted verification cleanup failed; inspect test fixtures before activation');
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 verifyHosted({importData:process.argv.includes('--import'),storageProbe:process.argv.includes('--storage-probe')}).then(report=>{
  fs.writeFileSync('artifacts/hosted-verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }).catch(error=>{console.error('Hosted verification stopped: '+(error.verificationLabel||'configuration, network, or service check failed; raw error withheld to protect credentials')+'. Backend not activated.');process.exitCode=1;});
}
