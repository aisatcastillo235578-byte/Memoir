import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import sharp from 'sharp';
import {startServer} from '../../server/index.mjs';
import {createAdmin,digest} from '../../server/auth.mjs';

const temporary=await mkdtemp(path.join(os.tmpdir(),'memoir-admin-api-'));
let base='',runtime,cookie='',csrf='';const email='owner@example.test',password=randomBytes(24).toString('base64url');
async function boot(){runtime=startServer({port:0,directory:temporary,origin:()=>base});await once(runtime.server,'listening');base=`http://127.0.0.1:${runtime.server.address().port}`;}
async function call(route,{method='GET',data,raw,type,auth=true,origin=base,token=csrf}={}){
 const response=await fetch(base+route,{method,redirect:'manual',headers:{...(auth&&cookie?{Cookie:cookie}:{}),...(method!=='GET'?{Origin:origin}:{}),...(token?{'X-CSRF-Token':token}:{}),...(data?{'Content-Type':'application/json'}:{}),...(type?{'Content-Type':type}:{})},body:data?JSON.stringify(data):raw});
 const isJson=(response.headers.get('content-type')||'').includes('json');const value=isJson?await response.json():await response.arrayBuffer();return {response,value,status:response.status};
}
async function login(){const result=await call('/api/admin/login',{method:'POST',data:{email,password},auth:false});assert.equal(result.status,200);cookie=result.response.headers.get('set-cookie').split(';')[0];csrf=result.value.csrf;assert.match(result.response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);return cookie;}
async function content(){return (await call('/api/admin/content')).value;}
async function entry(id){return (await content()).entries.find(item=>item.id===id);}
async function save(id,data,revision){const result=await call('/api/admin/content/'+id,{method:'PUT',data:{data,revision:revision??(await entry(id)).revision}});return result;}
async function publish(id){return call(`/api/admin/content/${id}/publish`,{method:'POST',data:{revision:(await entry(id)).revision}});}
try{
 await boot();await createAdmin(runtime.backend.db,email,password);
 const stored=runtime.backend.db.prepare('SELECT password FROM admin').get().password;assert.match(stored,/^scrypt\$131072\$8\$1\$/);assert(!stored.includes(password));
 assert.equal((await call('/admin',{auth:false})).status,303);
 assert.equal((await call('/api/admin/content',{auth:false})).status,401);
 assert.equal((await call('/api/admin/content',{method:'POST',data:{},auth:false})).status,401);
 assert.equal((await call('/api/admin/login',{method:'POST',data:{email,password},origin:'https://evil.invalid'})).status,403);
 await login();assert.equal((await call('/api/admin/session')).status,200);
 assert.equal((await call('/api/admin/register',{method:'POST',data:{email,password}})).status,404);
 assert.equal((await call('/api/admin/content',{method:'POST',data:{},token:'wrong'})).status,403);
 assert.equal((await call('/api/admin/content',{method:'POST',data:{},origin:'https://evil.invalid'})).status,403);
 assert.equal(runtime.backend.db.prepare('SELECT token FROM sessions').get().token,digest(cookie.split('=')[1]));
 const empty=(await call('/api/content',{auth:false})).value;assert.deepEqual(empty.chapters['year-2'].projects,[]);assert.deepEqual(empty.chapters['year-2'].reflections,[]);
 assert.equal((await call('/api/admin/media',{method:'POST',raw:Buffer.from('<svg/>'),type:'image/svg+xml'})).status,415);
 assert.equal((await call('/api/admin/media',{method:'POST',raw:Buffer.from('<script>alert(1)</script>'),type:'image/png'})).status,415);
 assert.equal((await call('/api/admin/media',{method:'POST',raw:Buffer.alloc(11*1024*1024),type:'image/png'})).status,413);
 const png=await sharp({create:{width:20,height:20,channels:3,background:'#E27657'}}).png().toBuffer();
 const upload=await call('/api/admin/media',{method:'POST',raw:png,type:'image/png'});assert.equal(upload.status,201);const image=upload.value.id;
 assert.equal((await call('/media/'+image,{auth:false})).status,404);assert.equal((await call('/media/'+image)).status,200);
 const project={title:'API test project',description:'Draft-only description',images:[image],subject:'Test subject',date:'2026-12-04',technologies:['React'],reflection:[{type:'paragraph',text:'Private project reflection'}]};
 const created=await call('/api/admin/content',{method:'POST',data:{chapter:'year-2',kind:'project',data:project}});assert.equal(created.status,201);const id=created.value.id;
 assert.deepEqual((await call('/api/content',{auth:false})).value.chapters['year-2'].projects,[]);
 assert.equal((await save(id,{...project,reflection:[{type:'script',text:'bad'}]})).status,400);
 assert.equal((await publish(id)).status,200);assert.equal((await call('/media/'+image,{auth:false})).status,200);
 let pub=(await call('/api/content',{auth:false})).value.chapters['year-2'].projects;assert.equal(pub[0].description,project.description);assert(!('draft' in pub[0]));
 const revision=(await entry(id)).revision;assert.equal((await save(id,{...project,description:'Not published yet'},revision)).status,200);
 assert.equal((await save(id,project,revision)).status,409);
 assert.equal((await call('/api/content',{auth:false})).value.chapters['year-2'].projects[0].description,project.description);
 assert.equal((await call('/api/admin/media/'+image,{method:'DELETE'})).status,409);
 const second=await call('/api/admin/content',{method:'POST',data:{chapter:'year-2',kind:'project',data:{title:'Second test project'}}});
 assert.equal((await publish(second.value.id)).status,200);
 assert.equal((await call('/api/admin/order',{method:'PUT',data:{chapter:'year-2',kind:'project',ids:[second.value.id,id]}})).status,200);
 assert.equal((await call('/api/content',{auth:false})).value.chapters['year-2'].projects[0].id,second.value.id);
 assert.equal((await call('/api/admin/order',{method:'PUT',data:{chapter:'year-2',kind:'project',ids:[id,id]}})).status,400);
 const reflection=await call('/api/admin/content',{method:'POST',data:{chapter:'year-2',kind:'reflection',data:{title:'Yearly reflection',body:[{type:'heading',text:'Lessons'},{type:'list',items:['One','Two']},{type:'image',imageId:image,alt:'Test image'}]}}});assert.equal((await publish(reflection.value.id)).status,200);
 const memory=await call('/api/admin/content',{method:'POST',data:{chapter:'year-2',kind:'memory',data:{title:'Memory',images:[image]}}});assert.equal((await publish(memory.value.id)).status,200);
 const about=await call('/api/admin/content',{method:'POST',data:{chapter:'about',kind:'about',data:{title:'About test',body:[{type:'paragraph',text:'<img src=x onerror=alert(1)>'}]}}});assert.equal((await publish(about.value.id)).status,200);
 await new Promise(resolve=>runtime.server.close(resolve));await boot();
 assert.equal((await call('/api/admin/session')).status,200,'Sessions persist after restart');
 assert.equal((await call('/api/content',{auth:false})).value.chapters['year-2'].projects.length,2,'Published content persists after restart');
 for(const route of ['/.memoir-data/memoir.sqlite','/server/api.mjs','/.env','/media/not-an-id'])assert.equal((await call(route,{auth:false})).status,404);
 const first=cookie;await login();assert.notEqual(cookie,first);
 runtime.backend.db.prepare('UPDATE sessions SET seen=? WHERE token=?').run(Date.now()-31*60*1000,digest(cookie.split('=')[1]));
 assert.equal((await call('/api/admin/session')).status,401,'Idle sessions expire');await login();
 runtime.backend.db.prepare('UPDATE sessions SET created=? WHERE token=?').run(Date.now()-13*60*60*1000,digest(cookie.split('=')[1]));
 assert.equal((await call('/api/admin/session')).status,401,'Absolute session lifetime expires');await login();
 assert.equal((await call('/api/admin/account',{method:'PUT',data:{email,currentPassword:'incorrect',newPassword:password}})).status,403);
 const newPassword=randomBytes(24).toString('base64url');assert.equal((await call('/api/admin/account',{method:'PUT',data:{email,currentPassword:password,newPassword}})).status,200);
 assert.equal((await call('/api/admin/session')).status,401);
 for(let i=0;i<10;i++)assert.equal((await call('/api/admin/login',{method:'POST',auth:false,data:{email,password:'wrong'}})).status,401);
 assert.equal((await call('/api/admin/login',{method:'POST',auth:false,data:{email,password:'wrong'}})).status,429);
 // A different rate-limit window permits the new credential; do not weaken production limits.
 runtime.backend.db.exec('DELETE FROM attempts');
 const signed=await call('/api/admin/login',{method:'POST',auth:false,data:{email,password:newPassword}});assert.equal(signed.status,200);cookie=signed.response.headers.get('set-cookie').split(';')[0];csrf=signed.value.csrf;
 assert.equal((await call('/api/admin/logout',{method:'POST',data:{}})).status,200);assert.equal((await call('/api/admin/session')).status,401);
 await new Promise(resolve=>runtime.server.close(resolve));
 runtime=startServer({port:0,directory:temporary,origin:'https://memoir.example.test',production:true});await once(runtime.server,'listening');base=`http://127.0.0.1:${runtime.server.address().port}`;
 const secure=await call('/api/admin/login',{method:'POST',auth:false,origin:'https://memoir.example.test',data:{email,password:newPassword}});
 assert.equal(secure.status,200);assert.match(secure.response.headers.get('set-cookie'),/^__Host-memoir_admin=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=43200; Secure$/);
 console.log('PASS: single-admin hashing, authorization, CSRF/origin, sessions/rotation/revocation/logout, rate limits, safe uploads/private media, draft snapshots, conflict checks, publishing/reordering, rich reflections/memories/About, persistence, private-file boundaries');
}finally{
 if(runtime?.server.listening)await new Promise(resolve=>runtime.server.close(resolve));
 const resolved=path.resolve(temporary);assert(resolved.startsWith(path.resolve(os.tmpdir())+path.sep+'memoir-admin-api-'));await rm(resolved,{recursive:true,force:true});
}
