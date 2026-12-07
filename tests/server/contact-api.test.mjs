import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createSupabaseBackend} from '../../server/supabase-api.mjs';

let origin,clock=100000,touched=0;const rows=[],csrf='a'.repeat(64),serverKey='sb_'+'secret_'+'contact_contract_fixture';
function clientFactory(url,key,options){
 if(key===serverKey)return {async rpc(name,data){
  if(name==='contact_form_ready')return {data:true};
  assert.equal(name,'accept_contact_message');assert.match(data.p_ip,/^[a-f0-9]{64}$/);assert.match(data.p_fingerprint,/^[a-f0-9]{64}$/);
  const existing=rows.find(r=>r.id===data.p_id);if(existing)return {data:{status:'ok',created:false,id:existing.id}};
  rows.push({id:data.p_id,sender_name:data.p_name,email:data.p_email,message:data.p_message,is_read:false});return {data:{status:'ok',created:true,id:data.p_id}};
 }};
 const jwt=options.global?.headers.Authorization;
 return {auth:{async getUser(token){return {data:{user:['admin','other'].includes(token)?{id:token,email:token+'@example.com'}:null}};}},async rpc(name){if(name==='is_memoir_admin')return {data:jwt==='Bearer admin'};assert.equal(jwt,'Bearer admin');assert.equal(name,'contact_inbox');touched++;return {data:{messages:rows,total:rows.length,unread:rows.filter(r=>!r.is_read).length}};},from(table){assert.equal(jwt,'Bearer admin');assert.equal(table,'contact_messages');touched++;let remove=false,values,id;const q={update(v){values=v;return q;},delete(){remove=true;return q;},eq(k,v){assert.equal(k,'id');id=v;return q;},async select(){const index=rows.findIndex(r=>r.id===id);if(index<0)return {data:[]};if(remove)rows.splice(index,1);else Object.assign(rows[index],values);return {data:[{id}]};}};return q;}};
}
const backend=createSupabaseBackend({url:'https://example.test',key:'sb_publishable_fixture_only',rateSecret:'x'.repeat(40),rateLimitKey:serverKey,clientFactory,origin:()=>origin,contactOptions:{now:()=>clock,resendKey:'',from:''}});
const server=http.createServer((req,res)=>backend.handle(req,res));server.listen(0,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
async function call(path,{method='GET',data,cookie='',headers={}}={}){const response=await fetch(origin+path,{method,headers:{Origin:origin,Cookie:cookie,'X-CSRF-Token':csrf,...(data?{'Content-Type':'application/json'}:{}),...headers},body:data?JSON.stringify(data):undefined});const value=await response.json();assert(!JSON.stringify(value).includes(serverKey));assert.equal(response.headers.get('cache-control'),'no-store');return {status:response.status,value};}
const adminCookie=`memoir_sb_access=admin; memoir_sb_csrf=${csrf}`,otherCookie=`memoir_sb_access=other; memoir_sb_csrf=${csrf}`;
try{
 const challenge=(await call('/api/contact/challenge')).value.challenge;clock+=1001;
 const data={name:'Visitor',email:'visitor@example.com',message:'Private fixture',submissionId:randomUUID(),challenge};
 assert.equal((await call('/api/contact',{method:'POST',data,headers:{Origin:'https://evil.example'}})).status,403);
 assert.equal((await call('/api/contact',{method:'POST',data:{...data,message:''}})).status,400);
 assert.equal((await call('/api/contact',{method:'POST',data:{...data,message:'x'.repeat(25000)}})).status,413);
 assert.equal((await call('/api/contact',{method:'POST',data})).status,200);
 assert.equal((await call('/api/contact',{method:'POST',data})).status,200);assert.equal(rows.length,1);
 for(const cookie of ['',otherCookie]){
  assert([401,403].includes((await call('/api/admin/messages',{cookie})).status));
  for(const method of ['PATCH','DELETE'])assert([401,403].includes((await call('/api/admin/messages/'+data.submissionId,{cookie,method,data:method==='PATCH'?{is_read:true}:undefined})).status));
 }
 assert.equal(touched,0,'Unauthorized requests never query private messages');
 assert.equal((await call('/api/admin/messages',{cookie:adminCookie})).value.unread,1);
 assert.equal((await call('/api/admin/messages?offset=-1',{cookie:adminCookie})).status,400);
 assert.equal((await call('/api/admin/messages/'+data.submissionId,{cookie:adminCookie,method:'PATCH',data:{is_read:true},headers:{'X-CSRF-Token':'wrong'}})).status,403);
 assert.equal((await call('/api/admin/messages/'+data.submissionId,{cookie:adminCookie,method:'PATCH',data:{message:'tamper'}})).status,400);
 assert.equal((await call('/api/admin/messages/'+data.submissionId,{cookie:adminCookie,method:'PATCH',data:{is_read:true}})).status,200);assert.equal(rows[0].is_read,true);
 assert.equal((await call('/api/admin/messages/'+data.submissionId,{cookie:adminCookie,method:'DELETE'})).status,200);assert.equal(rows.length,0);
 console.log('PASS contact HTTP: origin, bounded JSON, validation, duplicate retries, private inbox auth, CSRF, read status and deletion.');
}finally{await new Promise(resolve=>server.close(resolve));}
