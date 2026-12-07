import {createClient} from '@supabase/supabase-js';
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import sharp from 'sharp';
import {fail,chapterIds,kinds,validateContent,referencedMedia} from './content.mjs';
import {securityHeaders} from '../config/security-headers.js';
import {assertPublishableKey,assertServerKey} from './supabase-config.mjs';
import {createContactService} from './contact.mjs';

export const supabaseConfigured=()=>!!(process.env.VITE_SUPABASE_URL||process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const token=()=>randomBytes(32).toString('hex'),id=()=>randomBytes(16).toString('hex');
const table=kind=>kind==='reflection'?'reflections':'projects';
export const publicColumns='id,chapter,kind,position,published,published_at';
function checked(result){if(result.error)fail(503,'The archive database is unavailable. Please try again.');return result.data;}
async function read(req,limit=262144){
 if(req.body!==undefined){const value=Buffer.isBuffer(req.body)?req.body:Buffer.from(typeof req.body==='string'?req.body:JSON.stringify(req.body));if(value.length>limit)fail(413,'Request is too large.');return value;}
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>limit)fail(413,'Request is too large.');chunks.push(chunk);}return Buffer.concat(chunks);
}
async function json(req){if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'Send JSON content.');try{const value=JSON.parse((await read(req)).toString());if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'Send a JSON object.');return value;}catch(e){if(e.status)throw e;fail(400,'Invalid JSON.');}}
const reply=(res,status,value)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));};
export function contentReferences(data){return [...referencedMedia(data),...(data.attachments||[])];}
export function cleanContent(kind,data){const clean=validateContent(kind,data);if(data.attachments!==undefined){if(!Array.isArray(data.attachments)||data.attachments.length>20||data.attachments.some(v=>typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v)))fail(400,'Invalid attachments.');clean.attachments=[...new Set(data.attachments)];}return clean;}

export function createSupabaseBackend({url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY,origin=process.env.APP_ORIGIN,production=process.env.NODE_ENV==='production',rateSecret=process.env.SUPABASE_RATE_LIMIT_SECRET,rateLimitKey=process.env.SUPABASE_RATE_LIMIT_KEY,clientFactory=createClient,contactOptions={}}={}){
 if(!url||!key||!rateSecret||rateSecret.length<32)throw Error('Configure Supabase URL, publishable key, APP_ORIGIN and a 32+ character server-only rate-limit secret.');
 assertPublishableKey(key);
 if(rateLimitKey)assertServerKey(rateLimitKey);
 const parsed=new URL(url);if(parsed.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(parsed.hostname))throw Error('Supabase URL must use HTTPS.');
 if(production&&(typeof origin!=='string'||!origin.startsWith('https://')))throw Error('Production APP_ORIGIN must use HTTPS.');
 const prefix=production?'__Host-memoir_sb_':'memoir_sb_';
 const client=jwt=>clientFactory(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},...(jwt?{global:{headers:{Authorization:`Bearer ${jwt}`}}}:{})});
 // Separate stateless client: never sign in, accept a user token, or use this
 // privileged credential for archive content, Storage, or admin authorization.
 // Its only uses are server-only login-budget and contact-submission RPCs.
 const budgetClient=rateLimitKey?clientFactory(url,rateLimitKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}):null;
 const contact=createContactService({...contactOptions,db:budgetClient,secret:rateSecret});
 function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(v=>v.trim().split(/=(.*)/s)).filter(v=>v.length>=2).map(([k,v])=>[k,v]));}
 function setCookies(res,session,csrf){res.setHeader('Set-Cookie',[['access',session?.access_token],['refresh',session?.refresh_token],['csrf',csrf]].map(([name,value])=>`${prefix+name}=${value||''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${session?43200:0}${production?'; Secure':''}`));}
 function sameOrigin(req){const expected=typeof origin==='function'?origin():origin;if(req.headers.origin!==expected||req.headers['sec-fetch-site']==='cross-site')fail(403,'Request origin is not allowed.');}
 function csrfCheck(req,c){sameOrigin(req);const a=Buffer.from(c[prefix+'csrf']||''),b=Buffer.from(req.headers['x-csrf-token']||'');if(a.length!==64||a.length!==b.length||!timingSafeEqual(a,b))fail(403,'Refresh your session and try again.');}
 async function admin(req,res,mutation=false){
  const c=cookies(req);if(mutation)csrfCheck(req,c);
  let jwt=c[prefix+'access'],auth=client(),user=jwt?(await auth.auth.getUser(jwt)).data?.user:null;
  if(!user&&c[prefix+'refresh']){
   const {data,error}=await auth.auth.refreshSession({refresh_token:c[prefix+'refresh']});
   if(!error&&data.session){jwt=data.session.access_token;user=(await auth.auth.getUser(jwt)).data?.user;if(user)setCookies(res,data.session,c[prefix+'csrf']);}
  }
  if(!user)fail(401,'Sign in to continue.');const db=client(jwt);
  if(checked(await db.rpc('is_memoir_admin'))!==true)fail(403,'This account is not authorized to manage MEMOIR.');
  return {db,user,csrf:c[prefix+'csrf'],jwt};
 }
 async function paged(db,name,columns='*',sort='position'){const result=[];for(let offset=0;;offset+=1000){const batch=checked(await db.from(name).select(columns).order(sort,{ascending:sort!=='created'}).order('id').range(offset,offset+999));result.push(...batch);if(batch.length<1000)return result;}}
 async function rows(db,columns='*'){return (await Promise.all(['projects','reflections'].map(name=>paged(db,name,columns)))).flat();}
 async function checkMedia(db,data){const ids=contentReferences(data);if(ids.length){const found=checked(await db.from('attachments').select('id,mime').in('id',ids));if(new Set(ids).size!==found.length)fail(400,'An attachment no longer exists.');if(referencedMedia(data).some(id=>found.find(f=>f.id===id)?.mime!=='image/webp')||(data.attachments||[]).some(id=>found.find(f=>f.id===id)?.mime!=='application/pdf'))fail(400,'Use images in image fields and PDFs in attachments.');}}
 async function handle(req,res){
  const p=new URL(req.url,'http://localhost').pathname.replace(/^\/api\/media\//,'/media/'),method=req.method;
  if(!p.startsWith('/api/')&&!p.startsWith('/media/'))return false;
  for(const [k,v]of Object.entries(securityHeaders))res.setHeader(k,v);
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   if(p==='/api/contact/challenge'&&method==='GET'){reply(res,200,await contact.challenge());return true;}
   if(p==='/api/contact'&&method==='POST'){
    sameOrigin(req);
    if(Number(req.headers['content-length']||0)>24000)fail(413,'Message is too large.');
    const input=await read(req,24000);
    req.body=input;
    const data=await json(req),ip=production?(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown').split(',')[0].trim():req.socket?.remoteAddress;
    reply(res,200,await contact.submit(data,ip));return true;
   }
   if(p==='/api/content'&&method==='GET'){
    const records=await rows(client(),publicColumns),chapters=Object.fromEntries([...chapterIds,'contact'].map(id=>[id,{projects:[],memories:[],reflections:[],about:null}]));
    for(const row of records){if(!row.published)continue;const data={...row.published,id:row.id,images:(row.published.images||[]).map(id=>({src:`/media/${id}`,alt:''})),attachments:(row.published.attachments||[]).map(id=>({url:`/media/${id}`,name:'Download attachment'}))};const chapter=chapters[row.chapter];if(!chapter)continue;if(row.kind==='about')chapter.about=data;else chapter[{project:'projects',memory:'memories',reflection:'reflections'}[row.kind]].push(data);}
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=30, stale-while-revalidate=30');reply(res,200,{chapters});return true;
   }
   if(p.startsWith('/media/')&&method==='GET'){
    const mediaId=p.slice(7);if(!/^[a-f0-9]{32}$/.test(mediaId))fail(404,'File not found.');
    let db=client(),record=checked(await db.from('attachments').select('storage_path,mime,name').eq('id',mediaId).maybeSingle());
    if(!record){try{db=(await admin(req,res)).db;}catch(e){if(e.status===401||e.status===403)fail(404,'File not found.');throw e;}record=checked(await db.from('attachments').select('storage_path,mime,name').eq('id',mediaId).maybeSingle());}
    if(!record)fail(404,'File not found.');const signed=checked(await db.storage.from('memoir-private').createSignedUrl(record.storage_path,60,record.mime==='application/pdf'?{download:record.name}:undefined));
    res.writeHead(302,{Location:signed.signedUrl});res.end();return true;
   }
   if(p==='/api/admin/login'&&method==='POST'){
    sameOrigin(req);const data=await json(req);if(typeof data.email!=='string'||typeof data.password!=='string'||data.email.length>320||data.password.length>256)fail(400,'Enter an email and password.');
    const auth=client(),ip=production?req.headers['x-forwarded-for']?.split(',')[0]:req.socket?.remoteAddress;
    if(!budgetClient)fail(503,'Administrator sign-in is unavailable. Configure the server login budget credential.');
    for(const value of ['ip:'+ip,'email:'+data.email.toLowerCase().trim()]){const hash=createHmac('sha256',rateSecret).update(value).digest('hex');if(checked(await budgetClient.rpc('consume_login_budget',{p_key:hash}))!==true)fail(429,'Too many attempts. Try again in 15 minutes.');}
    const {data:result,error}=await auth.auth.signInWithPassword({email:data.email,password:data.password});
    if(error||!result.session)fail(error?.status===429?429:401,'Email or password is incorrect.');
    const db=client(result.session.access_token);if(checked(await db.rpc('is_memoir_admin'))!==true){await auth.auth.signOut();fail(403,'This account is not authorized to manage MEMOIR.');}
    const csrf=token();setCookies(res,result.session,csrf);reply(res,200,{email:result.user.email,csrf,backend:'supabase',maxUpload:3*1024*1024});return true;
   }
   const s=await admin(req,res,!['GET','HEAD'].includes(method)),db=s.db;
   if(p==='/api/admin/messages'&&method==='GET'){
    const params=new URL(req.url,'http://localhost').searchParams,q=(params.get('q')||'').trim(),filter=params.get('status')||'all',offset=Number(params.get('offset')||0);
    if(q.length>100||!['all','unread','read'].includes(filter)||!Number.isSafeInteger(offset)||offset<0||offset>100000)fail(400,'Invalid inbox filter.');
    const result=checked(await db.rpc('contact_inbox',{p_query:q,p_status:filter,p_offset:offset}));
    reply(res,200,result);return true;
   }
   const message=p.match(/^\/api\/admin\/messages\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
   if(message&&['PATCH','DELETE'].includes(method)){
    let query;
    if(method==='PATCH'){const value=await json(req);if(typeof value.is_read!=='boolean')fail(400,'Choose read or unread.');query=db.from('contact_messages').update({is_read:value.is_read});}
    else query=db.from('contact_messages').delete();
    const result=checked(await query.eq('id',message[1]).select('id'));if(!result.length)fail(404,'Message not found.');reply(res,200,{ok:true});return true;
   }
   if(p==='/api/admin/session'&&method==='GET'){reply(res,200,{email:s.user.email,csrf:s.csrf,backend:'supabase',maxUpload:3*1024*1024});return true;}
   if(p==='/api/admin/logout'&&method==='POST'){
    // Revoke the actual Supabase session, not only the browser cookie.
    const auth=client(),restored=await auth.auth.setSession({access_token:s.jwt,refresh_token:cookies(req)[prefix+'refresh']});if(restored.error)fail(503,'Sign out could not be confirmed. Try again.');const out=await auth.auth.signOut();if(out.error)fail(503,'Sign out could not be confirmed. Try again.');setCookies(res,null);reply(res,200,{ok:true});return true;
   }
   if(p==='/api/admin/account'&&method==='PUT'){
    const data=await json(req),auth=client(),login=await auth.auth.signInWithPassword({email:s.user.email,password:data.currentPassword});if(login.error)fail(403,'Current password is incorrect.');
    if(data.email!==s.user.email)fail(400,'Change the authorized email in the Supabase dashboard; reauthorize the same user UUID.');
    if(typeof data.newPassword!=='string'||data.newPassword.length<16||data.newPassword.length>256)fail(400,'Use a new password of 16–256 characters.');
    const changed=await auth.auth.updateUser({password:data.newPassword});if(changed.error)fail(400,'Password could not be updated. Check your Auth password policy.');await auth.auth.signOut({scope:'global'});setCookies(res,null);reply(res,200,{ok:true});return true;
   }
   if(p==='/api/admin/content'&&method==='GET'){reply(res,200,{entries:await rows(db),media:await paged(db,'attachments','*','created')});return true;}
   if(p==='/api/admin/content'&&method==='POST'){
    const {chapter,kind,data={}}=await json(req);if(![...chapterIds,'contact'].includes(chapter)||!kinds.includes(kind)||(chapter==='about')!==(kind==='about'))fail(400,'Invalid chapter or content type.');
    const draft=cleanContent(kind,data);await checkMedia(db,draft);const all=await rows(db),entryId=id();
    if(kind==='about'&&all.some(e=>e.kind==='about'))fail(409,'Edit the existing About page.');
    checked(await db.from(table(kind)).insert({id:entryId,chapter,kind,position:Math.max(-1,...all.filter(e=>e.chapter===chapter&&e.kind===kind).map(e=>e.position))+1,draft}));reply(res,201,{id:entryId});return true;
   }
   if(p==='/api/admin/order'&&method==='PUT'){
    const data=await json(req);if(!Array.isArray(data.ids)||!kinds.includes(data.kind)||data.ids.length>1000)fail(400,'Invalid order.');checked(await db.rpc('reorder_archive',{p_chapter:data.chapter,p_kind:data.kind,p_ids:data.ids}));reply(res,200,{ok:true});return true;
   }
   const match=p.match(/^\/api\/admin\/content\/([a-f0-9]{32})(?:\/(publish|unpublish))?$/);
   if(match){
    const row=(await rows(db)).find(e=>e.id===match[1]);if(!row)fail(404,'Content not found.');
    if(method==='DELETE'&&!match[2]){checked(await db.from(table(row.kind)).delete().eq('id',row.id));reply(res,200,{ok:true});return true;}
    if((method==='PUT'&&!match[2])||(method==='POST'&&match[2])){
     const data=await json(req);if(data.revision!==row.revision)fail(409,'This item changed in another tab. Reload before saving.');
     let change;if(!match[2]){change={draft:cleanContent(row.kind,data.data)};await checkMedia(db,change.draft);}else{if(match[2]==='publish'){if(!row.draft.title?.trim())fail(400,'Add a title before publishing.');await checkMedia(db,row.draft);}change={published:match[2]==='publish'?row.draft:null};}
     const result=checked(await db.from(table(row.kind)).update(change).eq('id',row.id).eq('revision',data.revision).select('id'));if(!result.length)fail(409,'This item changed in another tab.');reply(res,200,{ok:true});return true;
    }
   }
   if(p==='/api/admin/media'&&method==='POST'){
    const type=req.headers['content-type']==='application/octet-stream'?req.headers['x-memoir-upload-type']:req.headers['content-type'];if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(type))fail(415,'Upload JPEG, PNG, WebP, or PDF.');
    const input=await read(req,3*1024*1024),mediaId=id();let data,mime,width=0,height=0,name;
    if(type==='application/pdf'){
     if(input.subarray(0,5).toString()!=='%PDF-'||!input.subarray(-2048).includes(Buffer.from('%%EOF')))fail(415,'Invalid PDF file.');data=input;mime=type;name='attachment.pdf';
    }else{
     try{const pipeline=sharp(input,{limitInputPixels:40_000_000,failOn:'warning'}),meta=await pipeline.metadata();if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)fail(415,'Use a non-animated JPEG, PNG, or WebP image.');const output=await pipeline.rotate().resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer({resolveWithObject:true});data=output.data;width=output.info.width;height=output.info.height;mime='image/webp';name='image.webp';}catch(e){if(e.status)throw e;fail(415,'The image could not be decoded safely.');}
    }
    const storage_path=mediaId+(mime==='image/webp'?'.webp':'.pdf'),bucket=db.storage.from('memoir-private');checked(await bucket.upload(storage_path,data,{contentType:mime,upsert:false}));
    const result=await db.from('attachments').insert({id:mediaId,storage_path,name,mime,width,height,bytes:data.length});if(result.error){await bucket.remove([storage_path]);checked(result);}reply(res,201,{id:mediaId,width,height});return true;
   }
   const media=p.match(/^\/api\/admin\/media\/([a-f0-9]{32})$/);
   if(media&&method==='DELETE'){
    if((await rows(db)).some(e=>[e.draft,e.published].filter(Boolean).some(d=>contentReferences(d).includes(media[1]))))fail(409,'Remove this file from all drafts and published content first.');
    const record=checked(await db.from('attachments').select('storage_path').eq('id',media[1]).maybeSingle());if(record){checked(await db.storage.from('memoir-private').remove([record.storage_path]));checked(await db.from('attachments').delete().eq('id',media[1]));}reply(res,200,{ok:true});return true;
   }
   fail(404,'API endpoint not found.');
  }catch(e){if(!e.status)console.error('MEMOIR Supabase request failed:',e.name);reply(res,e.status||503,{error:e.status?e.message:'The archive service is unavailable. Please try again.'});return true;}
 }
 return {handle,async authorized(req,res){try{await admin(req,res);return true;}catch{return false;}},close(){}};
}
