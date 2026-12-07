import {randomBytes} from 'node:crypto';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {openStore} from './store.mjs';
import {digest,randomToken,verifyPassword,hashPassword,emailAddress} from './auth.mjs';
import {chapterIds,kinds,fail,HttpError,validateContent,referencedMedia,publicRecord} from './content.mjs';
import {securityHeaders} from '../config/security-headers.js';

const sessionLifetime=12*60*60*1000,idleLifetime=30*60*1000,maxUpload=10*1024*1024;
function body(req,limit){return new Promise((resolve,reject)=>{
 let length=0,done=false;const chunks=[];
 req.on('data',chunk=>{if(done)return;length+=chunk.length;if(length>limit){done=true;reject(new HttpError(413,'Request is too large.'));}else chunks.push(chunk);});
 req.on('end',()=>{if(!done){done=true;resolve(Buffer.concat(chunks));}});req.on('error',reject);req.on('aborted',()=>reject(new HttpError(400,'Request interrupted.')));
});}
async function json(req){if(!(req.headers['content-type']||'').startsWith('application/json'))fail(415,'Send JSON content.');try{const data=JSON.parse((await body(req,256*1024)).toString());if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Send a JSON object.');return data;}catch(error){if(error.status)throw error;fail(400,'Invalid JSON.');}}
function reply(res,status,value){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));}

export function createBackend({directory,origin=process.env.APP_ORIGIN||'http://127.0.0.1:5173',production=false,now=Date.now}={}){
 const expectedOrigin=()=>typeof origin==='function'?origin():origin;
 if(production&&!expectedOrigin().startsWith('https://'))throw Error('Production APP_ORIGIN must use HTTPS.');
 const store=openStore(directory),{db}=store,cookie=production?'__Host-memoir_admin':'memoir_admin';let activeHashes=0,activeUploads=0;
 function session(req){
  const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
  if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
  const row=db.prepare('SELECT * FROM sessions WHERE token=?').get(digest(token));
  if(!row)return null;if(now()-row.created>sessionLifetime||now()-row.seen>idleLifetime){db.prepare('DELETE FROM sessions WHERE token=?').run(row.token);return null;}
  db.prepare('UPDATE sessions SET seen=? WHERE token=?').run(now(),row.token);return row;
 }
 function setCookie(res,token,clear=false){res.setHeader('Set-Cookie',`${cookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear?0:sessionLifetime/1000}${production?'; Secure':''}`);}
 function sameOrigin(req){if(req.headers.origin!==expectedOrigin()||req.headers['sec-fetch-site']==='cross-site')fail(403,'Request origin is not allowed.');}
 function admin(req,mutation=false){const s=session(req);if(!s)fail(401,'Sign in to continue.');if(mutation){sameOrigin(req);if(req.headers['x-csrf-token']!==s.csrf)fail(403,'Refresh your session and try again.');}return s;}
 function checkMedia(data){for(const id of referencedMedia(data))if(!db.prepare('SELECT id FROM media WHERE id=?').get(id))fail(400,'An image no longer exists.');}
 function rate(key,limit){
  db.prepare('DELETE FROM attempts WHERE until<?').run(now());
  const row=db.prepare('SELECT count FROM attempts WHERE key=?').get(key);if(row?.count>=limit)fail(429,'Too many login attempts. Try again in 15 minutes.');
  db.prepare('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key,now()+15*60*1000);
 }
 function rows(){return db.prepare('SELECT * FROM entries ORDER BY position,updated,id').all();}
 async function handle(req,res){
  let url;try{url=new URL(req.url,'http://localhost');}catch{reply(res,400,{error:'Invalid URL.'});return true;}
  const p=url.pathname,method=req.method;
  if(!p.startsWith('/api/')&&!p.startsWith('/media/'))return false;
  for(const [name,value]of Object.entries(securityHeaders))res.setHeader(name,value);
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   if(method==='GET'&&p==='/api/content'){
    const chapters=Object.fromEntries(chapterIds.map(id=>[id,{projects:[],memories:[],reflections:[],about:null}]));
    for(const row of rows().filter(row=>row.published)){
     const record=publicRecord(row),chapter=chapters[row.chapter];
     if(row.kind==='about')chapter.about=record;else chapter[{project:'projects',memory:'memories',reflection:'reflections'}[row.kind]].push(record);
    }
    reply(res,200,{chapters});return true;
   }
   if(p.startsWith('/media/')&&method==='GET'){
    const id=p.slice(7);if(!/^[a-f0-9]{32}$/.test(id))fail(404,'Image not found.');
    const visible=rows().some(row=>row.published&&referencedMedia(JSON.parse(row.published)).includes(id));
    if(!visible&&!session(req))fail(404,'Image not found.');
    if(!db.prepare('SELECT id FROM media WHERE id=?').get(id))fail(404,'Image not found.');
    const data=await readFile(path.join(store.directory,'uploads',id+'.webp'));res.setHeader('Content-Type','image/webp');res.setHeader('Content-Disposition','inline');res.end(data);return true;
   }
   if(p==='/api/admin/login'&&method==='POST'){
    sameOrigin(req);rate('ip:'+digest(req.socket.remoteAddress||''),20);
    const data=await json(req);let email;try{email=emailAddress(data.email);}catch{email='invalid';}
    rate('account:'+digest(email),10);if(activeHashes>=2)fail(429,'Please try again shortly.');
    const account=db.prepare('SELECT * FROM admin WHERE id=1').get();let correct;
    activeHashes++;try{correct=await verifyPassword(data.password,account?.password);}finally{activeHashes--;}
    if(!correct||account?.email!==email)fail(401,'Email or password is incorrect.');
    db.prepare('DELETE FROM sessions WHERE created<? OR seen<?').run(now()-sessionLifetime,now()-idleLifetime);
    // Successful authentication always replaces any existing browser session.
    const old=session(req);if(old)db.prepare('DELETE FROM sessions WHERE token=?').run(old.token);
    const token=randomToken(),csrf=randomToken();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),csrf,now(),now());
    db.prepare('DELETE FROM attempts WHERE key=?').run('account:'+digest(email));setCookie(res,token);reply(res,200,{email,csrf});return true;
   }
   const mutation=!['GET','HEAD'].includes(method),s=admin(req,mutation);
   if(p==='/api/admin/session'&&method==='GET'){reply(res,200,{email:db.prepare('SELECT email FROM admin').get().email,csrf:s.csrf});return true;}
   if(p==='/api/admin/logout'&&method==='POST'){db.prepare('DELETE FROM sessions WHERE token=?').run(s.token);setCookie(res,'',true);reply(res,200,{ok:true});return true;}
   if(p==='/api/admin/account'&&method==='PUT'){
    const data=await json(req),account=db.prepare('SELECT * FROM admin').get();
    if(activeHashes>=2)fail(429,'Please try again shortly.');activeHashes++;
    try{if(!await verifyPassword(data.currentPassword,account.password))fail(403,'Current password is incorrect.');
     let email;try{email=emailAddress(data.email);}catch{fail(400,'Enter a valid administrator email.');}
     if(data.newPassword&&(typeof data.newPassword!=='string'||data.newPassword.length<16||data.newPassword.length>256))fail(400,'Use a password of 16–256 characters.');
     const password=data.newPassword?await hashPassword(data.newPassword):account.password;
     db.prepare('UPDATE admin SET email=?,password=? WHERE id=1').run(email,password);db.exec('DELETE FROM sessions');
    }finally{activeHashes--;}
    setCookie(res,'',true);reply(res,200,{ok:true});return true;
   }
   if(p==='/api/admin/content'&&method==='GET'){reply(res,200,{entries:rows().map(r=>({...r,draft:JSON.parse(r.draft),published:r.published?JSON.parse(r.published):null})),media:db.prepare('SELECT * FROM media ORDER BY created DESC').all()});return true;}
   if(p==='/api/admin/content'&&method==='POST'){
    const {chapter,kind,data={}}=await json(req);
    if(!chapterIds.includes(chapter)||!kinds.includes(kind)||(chapter==='about')!==(kind==='about'))fail(400,'Invalid chapter or content type.');
    if(kind==='about'&&db.prepare("SELECT id FROM entries WHERE kind='about'").get())fail(409,'Edit the existing About page.');
    const clean=validateContent(kind,data);checkMedia(clean);const id=randomBytes(16).toString('hex'),position=db.prepare('SELECT COALESCE(MAX(position),-1)+1 AS n FROM entries WHERE chapter=? AND kind=?').get(chapter,kind).n;
    db.prepare('INSERT INTO entries(id,chapter,kind,position,draft,updated) VALUES(?,?,?,?,?,?)').run(id,chapter,kind,position,JSON.stringify(clean),new Date(now()).toISOString());reply(res,201,{id});return true;
   }
   if(p==='/api/admin/order'&&method==='PUT'){
    const {chapter,kind,ids}=await json(req),existing=db.prepare('SELECT id FROM entries WHERE chapter=? AND kind=?').all(chapter||'',kind||'').map(r=>r.id);
    if(!Array.isArray(ids)||ids.length!==existing.length||new Set(ids).size!==ids.length||ids.some(id=>!existing.includes(id)))fail(400,'Order must include each item exactly once.');
    db.exec('BEGIN IMMEDIATE');try{ids.forEach((id,index)=>db.prepare('UPDATE entries SET position=? WHERE id=?').run(index,id));db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
    reply(res,200,{ok:true});return true;
   }
   const match=p.match(/^\/api\/admin\/content\/([a-f0-9]{32})(?:\/(publish|unpublish))?$/);
   if(match){
    const row=db.prepare('SELECT * FROM entries WHERE id=?').get(match[1]);if(!row)fail(404,'Content not found.');
    if(method==='PUT'&&!match[2]){
     const data=await json(req);if(data.revision!==row.revision)fail(409,'This item changed in another tab. Reload it before saving.');
     const clean=validateContent(row.kind,data.data);checkMedia(clean);
     const result=db.prepare('UPDATE entries SET draft=?,revision=revision+1,updated=? WHERE id=? AND revision=?').run(JSON.stringify(clean),new Date(now()).toISOString(),row.id,data.revision);if(!result.changes)fail(409,'This item changed in another tab. Reload it before saving.');reply(res,200,{ok:true});return true;
    }
    if(method==='POST'&&match[2]){
     const data=await json(req);if(data.revision!==row.revision)fail(409,'Reload the latest draft before publishing.');
     if(match[2]==='publish'&&!JSON.parse(row.draft).title.trim())fail(400,'Add a title before publishing.');
     const result=db.prepare('UPDATE entries SET published=?,revision=revision+1,updated=? WHERE id=? AND revision=?').run(match[2]==='publish'?row.draft:null,new Date(now()).toISOString(),row.id,data.revision);if(!result.changes)fail(409,'This item changed in another tab. Reload it before publishing.');reply(res,200,{ok:true});return true;
    }
    if(method==='DELETE'&&!match[2]){db.prepare('DELETE FROM entries WHERE id=?').run(row.id);reply(res,200,{ok:true});return true;}
   }
   if(p==='/api/admin/media'&&method==='POST'){
    if(!['image/jpeg','image/png','image/webp'].includes(req.headers['content-type']))fail(415,'Upload JPEG, PNG, or WebP images.');
    if(activeUploads>=2)fail(429,'Wait for the current uploads to finish.');activeUploads++;
    try{
     if(db.prepare('SELECT COALESCE(SUM(bytes),0) AS n FROM media').get().n>1024**3)fail(413,'The 1 GiB image storage quota is full.');
     const input=await body(req,maxUpload);let output;
     const signature=input.subarray(0,12),jpeg=signature[0]===255&&signature[1]===216&&signature[2]===255,png=signature.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),webp=signature.toString('ascii',0,4)==='RIFF'&&signature.toString('ascii',8,12)==='WEBP';
     if(!jpeg&&!png&&!webp)fail(415,'The file is not a supported image.');
     try{const pipeline=sharp(input,{limitInputPixels:40_000_000,failOn:'warning'}),metadata=await pipeline.metadata();
      if(!['jpeg','png','webp'].includes(metadata.format)||metadata.pages>1)fail(415,'Use a non-animated JPEG, PNG, or WebP image.');
      output=await pipeline.rotate().resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer({resolveWithObject:true});
     }catch(error){if(error.status)throw error;fail(415,'The image could not be decoded safely.');}
     if(db.prepare('SELECT COALESCE(SUM(bytes),0) AS n FROM media').get().n+output.data.length>1024**3)fail(413,'The image storage quota is full.');
     const id=randomBytes(16).toString('hex');await writeFile(path.join(store.directory,'uploads',id+'.webp'),output.data,{flag:'wx',mode:0o600});
     db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run(id,output.info.width,output.info.height,output.data.length,new Date(now()).toISOString());reply(res,201,{id,width:output.info.width,height:output.info.height});return true;
    }finally{activeUploads--;}
   }
   const media=p.match(/^\/api\/admin\/media\/([a-f0-9]{32})$/);
   if(media&&method==='DELETE'){
    if(rows().some(row=>[row.draft,row.published].filter(Boolean).some(value=>referencedMedia(JSON.parse(value)).includes(media[1]))))fail(409,'Remove this image from all drafts and published content first.');
    await unlink(path.join(store.directory,'uploads',media[1]+'.webp')).catch(error=>{if(error.code!=='ENOENT')throw error;});db.prepare('DELETE FROM media WHERE id=?').run(media[1]);reply(res,200,{ok:true});return true;
   }
   fail(404,'API endpoint not found.');
  }catch(error){if(!error.status)console.error('MEMOIR API error:',error.code||error.name);reply(res,error.status||500,{error:error.status?error.message:'The request could not be completed.'});return true;}
 }
 return {...store,handle,authorized:req=>!!session(req)};
}
