import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import sharp from 'sharp';
import {createSupabaseBackend} from '../../server/supabase-api.mjs';

// HTTP contract tests inject the SDK boundary. Real SQL/RLS is tested separately
// in supabase.test.mjs; these do not claim a live Supabase deployment.
const records={projects:[],reflections:[],attachments:[]},files=new Map();let revoked=false,limited=false,budgetError=false,budgetCalls=[],passwordChecks=0;
const serverKey='sb_'+'secret_'+'contract_fixture_only';
const session={access_token:'test-access',refresh_token:'test-refresh'},user={id:'manual-admin',email:'admin@example.test'};
function factory(url,key,options){
 if(key===serverKey){
  assert.deepEqual(options,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  // No auth, table or Storage methods: privileged use beyond this RPC fails tests.
  return {async rpc(name,data){assert.equal(name,'consume_login_budget');assert.match(data.p_key,/^[a-f0-9]{64}$/);budgetCalls.push(data.p_key);return budgetError?{error:{code:'unavailable'}}:{data:!limited};}};
 }
 assert.equal(key,'sb_publishable_test_key_only','All content/Auth/Storage clients must use the public key');
 const jwt=options.global?.headers.Authorization?.slice(7),allowed=jwt==='test-access'&&!revoked;
 const auth={async getUser(token){return {data:{user:token==='test-access'&&!revoked?user:null}};},async signInWithPassword(data){passwordChecks++;return data.email===user.email&&data.password==='test-password'?{data:{session,user}}:{error:{status:400}};},async refreshSession(){return revoked?{error:{status:401}}:{data:{session}};},async setSession(){return {data:{session}};},async signOut(){revoked=true;return {error:null};},async updateUser(){return {data:{user}};}};
 return {auth,async rpc(name,data){if(name==='is_memoir_admin')return {data:allowed};if(name==='consume_login_budget')throw Error('Budget RPC used an unprivileged client');if(!allowed)return {error:{code:'42501'}};if(name==='reorder_archive'){const rows=records[data.p_kind==='reflection'?'reflections':'projects'].filter(r=>r.chapter===data.p_chapter&&r.kind===data.p_kind);if(rows.length!==data.p_ids.length)return {error:{code:'bad-order'}};data.p_ids.forEach((id,i)=>{rows.find(r=>r.id===id).position=i;});return {data:null};}},
 from(name){let op='read',value,filters=[],columns='*',single=false,bounds=[0,Infinity];const query={select(c='*'){columns=c;return query;},order(){return query;},range(a,b){bounds=[a,b];return query;},eq(k,v){filters.push(r=>r[k]===v);return query;},in(k,values){filters.push(r=>values.includes(r[k]));return query;},maybeSingle(){single=true;return query;},insert(v){op='insert';value=v;return query;},update(v){op='update';value=v;return query;},delete(){op='delete';return query;},then(resolve,reject){try{let rows=records[name].filter(r=>filters.every(f=>f(r)));if(!allowed){if(op!=='read')return resolve({error:{code:'42501'}});rows=rows.filter(r=>name==='attachments'?Object.values(records).flat().some(e=>e.published&&JSON.stringify(e.published).includes(r.id)):r.published);if(columns.includes('draft')||columns==='*'&&name!=='attachments')return resolve({error:{code:'42501'}});}
 if(op==='insert'){const row={...value,revision:1,updated:new Date().toISOString(),published:null};records[name].push(row);rows=[row];}
 if(op==='update')rows.forEach(r=>Object.assign(r,value,{revision:r.revision+1}));
 if(op==='delete')records[name]=records[name].filter(r=>!rows.includes(r));
 rows=rows.slice(bounds[0],bounds[1]+1);if(columns!=='*')rows=rows.map(r=>Object.fromEntries(columns.split(',').map(k=>[k,r[k]])));
 resolve({data:single?rows[0]||null:rows});}catch(e){reject(e);}}};return query;},
 storage:{from(){return {async upload(path,data){files.set(path,data);return {data:{path}};},async remove(paths){paths.forEach(p=>files.delete(p));return {data:[]};},async createSignedUrl(path,seconds,options){return {data:{signedUrl:'https://storage.example.test/'+path+'?expires='+seconds+(options?.download?'&download=1':'')}};}};}}};
}
let origin;const backend=createSupabaseBackend({url:'https://example.test',key:'sb_publishable_test_key_only',rateSecret:'x'.repeat(32),rateLimitKey:serverKey,origin:()=>origin,clientFactory:factory});
const noBudget=createSupabaseBackend({url:'https://example.test',key:'sb_publishable_test_key_only',rateSecret:'x'.repeat(32),rateLimitKey:'',origin:()=>origin,clientFactory:factory});
const server=http.createServer(async(req,res)=>{if(req.headers['x-test-parsed-body']==='1')req.body=Buffer.concat(await Array.fromAsync(req));return (req.headers['x-test-no-budget']?noBudget:backend).handle(req,res);});server.listen(0,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
let cookie='',csrf='';
async function call(route,{method='GET',data,body,type,authenticated=true,extra={}}={}){const response=await fetch(origin+route,{method,redirect:'manual',headers:{...(authenticated&&cookie?{Cookie:cookie}:{}),...(method!=='GET'?{Origin:origin,'X-CSRF-Token':csrf}:{}),...(data?{'Content-Type':'application/json'}:type?{'Content-Type':type}:{}),...extra},body:data?JSON.stringify(data):body});let value;try{value=await response.json();}catch{}assert(!JSON.stringify(value||{}).includes(serverKey),'Server credential must never be returned');return {status:response.status,value,response};}
try{
 assert.equal((await call('/api/admin/content')).status,401);
 assert.equal((await call('/api/admin/login',{method:'POST',data:{email:user.email,password:'wrong'},extra:{Origin:'https://evil.example'}})).status,403);
 assert.equal((await call('/api/admin/login',{method:'POST',data:{email:user.email,password:'test-password'},extra:{'X-Test-No-Budget':'1'}})).status,503);assert.equal(passwordChecks,0);assert.equal(budgetCalls.length,0);
 budgetError=true;assert.equal((await call('/api/admin/login',{method:'POST',data:{email:user.email,password:'test-password'}})).status,503);assert.equal(passwordChecks,0);budgetError=false;
 limited=true;assert.equal((await call('/api/admin/login',{method:'POST',data:{email:user.email,password:'wrong'}})).status,429);limited=false;
 assert.equal(passwordChecks,0);budgetCalls=[];
 const login=await call('/api/admin/login',{method:'POST',data:{email:user.email,password:'test-password'}});assert.equal(login.status,200);assert.equal(passwordChecks,1);assert.equal(budgetCalls.length,2);assert.notEqual(budgetCalls[0],budgetCalls[1]);assert(!JSON.stringify(login.value).includes('test-access'));const headers=login.response.headers.getSetCookie();assert.equal(headers.length,3);assert(headers.every(h=>h.includes('HttpOnly')&&h.includes('SameSite=Strict')));cookie=headers.map(h=>h.split(';')[0]).join('; ');csrf=login.value.csrf;
 assert.equal((await call('/api/admin/session')).status,200);
 assert.equal((await call('/api/admin/content',{method:'POST',data:{},extra:{'X-CSRF-Token':'bad'}})).status,403);
 const png=await sharp({create:{width:60,height:40,channels:3,background:'#e27657'}}).png().toBuffer();
 assert.equal((await call('/api/admin/media',{method:'POST',body:Buffer.from('<svg/>'),type:'image/png'})).status,415);
 assert.equal((await call('/api/admin/media',{method:'POST',body:Buffer.alloc(3*1024*1024+1),type:'image/png'})).status,413);
 const upload=await call('/api/admin/media',{method:'POST',body:png,type:'application/octet-stream',extra:{'X-Memoir-Upload-Type':'image/png','X-Test-Parsed-Body':'1'}});assert.equal(upload.status,201);const image=upload.value.id;
 const pdf=await call('/api/admin/media',{method:'POST',body:Buffer.from('%PDF-1.7\nexample\n%%EOF'),type:'application/pdf'});assert.equal(pdf.status,201);
 assert.equal((await call('/media/'+image,{authenticated:false})).status,404);assert.equal((await call('/media/'+image)).status,302);
 let draft={title:'Cloud project',images:[image],attachments:[pdf.value.id],reflection:[{type:'paragraph',text:'Saved reflection'}]};
 const created=await call('/api/admin/content',{method:'POST',data:{chapter:'year-2',kind:'project',data:draft}});assert.equal(created.status,201);const entry=created.value.id;
 assert.equal((await call('/api/content',{authenticated:false})).value.chapters['year-2'].projects.length,0);
 assert.equal((await call('/api/admin/content/'+entry+'/publish',{method:'POST',data:{revision:0}})).status,409);
 assert.equal((await call('/api/admin/content/'+entry+'/publish',{method:'POST',data:{revision:1}})).status,200);
 const published=await call('/api/content',{authenticated:false});assert.equal(published.value.chapters['year-2'].projects[0].title,'Cloud project');assert.equal(published.value.chapters['year-2'].projects[0].attachments.length,1);assert(!JSON.stringify(published.value).includes('draft'));assert(!JSON.stringify(published.value).includes(serverKey));
 assert.equal((await call('/media/'+image,{authenticated:false})).status,302);
 assert.equal((await call('/api/admin/content/'+entry,{method:'PUT',data:{revision:2,data:{...draft,title:'Private changed title'}}})).status,200);
 assert.equal((await call('/api/content',{authenticated:false})).value.chapters['year-2'].projects[0].title,'Cloud project');
 assert.equal((await call('/api/admin/media/'+image,{method:'DELETE'})).status,409);
 assert.equal((await call('/api/admin/content/'+entry+'/unpublish',{method:'POST',data:{revision:3}})).status,200);
 assert.equal((await call('/media/'+image,{authenticated:false})).status,404);
 assert.equal((await call('/api/admin/content/'+entry,{method:'DELETE'})).status,200);
 assert.equal((await call('/api/admin/media/'+image,{method:'DELETE'})).status,200);
 records.projects=Array.from({length:1001},(_,i)=>({id:i.toString(16).padStart(32,'0'),chapter:'year-1',kind:'project',position:i,published:{title:'Pagination fixture '+i,images:[]}}));
 assert.equal((await call('/api/content',{authenticated:false})).value.chapters['year-1'].projects.length,1001,'Public API must not truncate at the default PostgREST row limit');
 records.attachments=Array.from({length:1001},(_,i)=>({id:i.toString(16).padStart(32,'0'),mime:'image/webp'}));assert.equal((await call('/api/admin/content')).value.media.length,1001,'Media library must include subsequent PostgREST pages');
 assert.equal((await call('/api/admin/logout',{method:'POST'})).status,200);assert.equal((await call('/api/admin/session')).status,401);
 console.log('PASS: Supabase adapter HTTP contracts: cookies/no token disclosure, origin/CSRF, login budget, session/logout, real image decoding/limits, PDFs, draft/private media, publish/unpublish, stale saves, deletion guards');
}finally{await new Promise(resolve=>server.close(resolve));}
