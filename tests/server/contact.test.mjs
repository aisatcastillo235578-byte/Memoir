import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync,mkdtempSync,realpathSync,rmSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createContactService,validateMessage} from '../../server/contact.mjs';

const temporaryRoot=realpathSync(tmpdir()),directory=mkdtempSync(path.join(temporaryRoot,'memoir-contact-'));
let pg=new PGlite(directory);
const admin='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',sid='33333333-3333-4333-8333-333333333333';
try{
 await pg.exec(`create role anon;create role authenticated;create role service_role;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key);create table auth.sessions(id uuid primary key,user_id uuid references auth.users);
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema public,auth,storage to anon,authenticated,service_role;
 grant execute on function auth.uid(),auth.jwt() to anon,authenticated;
 alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id integer generated always as identity,bucket_id text,name text);
 alter table storage.objects enable row level security;grant select,insert,update,delete on storage.objects to anon,authenticated;`);
 for(const file of readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort())await pg.exec(readFileSync('supabase/migrations/'+file,'utf8'));
 await pg.query('insert into auth.users values($1),($2)',[admin,other]);await pg.query('insert into auth.sessions values($1,$2)',[sid,admin]);await pg.query('insert into public.administrators(user_id) values($1)',[admin]);
 async function role(name,user){await pg.exec('reset role');await pg.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(user?{sub:user,session_id:sid}:{})]);await pg.exec('set role '+name);}
 const rpc=async(name,args={})=>{try{const params=Object.values(args),result=await pg.query(`select public.${name}(${params.map((_,i)=>'$'+(i+1)).join(',')}) as value`,params);return {data:result.rows[0].value,error:null};}catch(error){return {data:null,error};}};
 const db={rpc};let clock=100000,emails=0,failEmail=false;
 const service=createContactService({db,secret:'s'.repeat(40),now:()=>clock,resendKey:'test-private-key',from:'MEMOIR <test@example.com>',fetchImpl:async(url,options)=>{
  emails++;assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(options.body);assert.equal(body.reply_to,'visitor@example.com');assert.deepEqual(body.to,['aisat.castillo235578@gmail.com']);assert(options.headers['Idempotency-Key']);if(failEmail)throw Error('Offline');return {ok:true};
 }});
 await role('service_role');const {challenge}=await service.challenge();clock+=1001;
 const input={name:'Visitor',email:'visitor@example.com',message:'A private hello <script>alert(1)</script>',submissionId:randomUUID(),challenge,website:''};
 assert.throws(()=>validateMessage({...input,email:'bad\r\nBCC:evil'}),/valid email|Check your email/);
 assert.throws(()=>validateMessage({...input,message:'x'.repeat(5001)}),/maximum/);
 await assert.rejects(service.submit({...input,challenge:'forged'},'127.0.0.1'),/refresh/);
 await assert.rejects(service.submit({...input,website:'spam'},'127.0.0.1'),/could not be accepted/);
 assert.equal((await service.submit(input,'127.0.0.1')).ok,true);assert.equal(emails,1);
 await service.submit(input,'127.0.0.1');await service.submit({...input,submissionId:randomUUID()},'127.0.0.1');assert.equal(emails,1,'Retries and same-content submissions must not resend email');
 await assert.rejects(service.submit({...input,message:'Changed'},'127.0.0.1'),/submission changed/);
 failEmail=true;await service.submit({...input,message:'Keep me despite failed email',submissionId:randomUUID()},'127.0.0.1');
 for(let i=0;i<3;i++)await service.submit({...input,message:'Additional '+i,submissionId:randomUUID()},'127.0.0.1');
 await assert.rejects(service.submit({...input,message:'Over budget',submissionId:randomUUID()},'127.0.0.1'),/Too many/);
 for(const [r,user] of [['anon',null],['authenticated',other],['authenticated',admin]]){
  await role(r,user);
  for(const name of ['contact_form_ready','accept_contact_message','record_contact_notification']){
   const allowed=(await pg.query('select has_function_privilege(current_user,p.oid,\'execute\') as allowed from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname=\'public\' and p.proname=$1',[name])).rows[0].allowed;assert.equal(allowed,false,`${r} cannot execute ${name}`);
  }
  await assert.rejects(pg.query("insert into public.contact_messages(id,sender_name,email,message,fingerprint) values($1,'Hacker','h@example.com','bad',$2)",[randomUUID(),'a'.repeat(64)]),/permission denied/);
  await assert.rejects(pg.query('select * from public.contact_submission_limits'),/permission denied/);
  if(r==='anon')await assert.rejects(pg.query('select id from public.contact_messages'),/permission denied/);
  else if(user===other){assert.equal((await pg.query('select id from public.contact_messages')).rows.length,0);assert.equal((await pg.query('delete from public.contact_messages returning id')).rows.length,0);assert.equal((await pg.query('update public.contact_messages set is_read=true returning id')).rows.length,0);}
 }
 const messages=(await pg.query('select id,message,notification_status from public.contact_messages')).rows;assert.equal(messages.length,5);assert.equal(messages[0].message,input.message);assert(messages.some(m=>m.notification_status==='failed'));
 await assert.rejects(pg.query("update public.contact_messages set message='changed'"),/permission denied/);
 assert.equal((await pg.query('select public.contact_inbox($1,$2,0) as value',['hello','all'])).rows[0].value.total,1);
 await pg.query('update public.contact_messages set is_read=true where id=$1',[input.submissionId]);
 assert.equal((await pg.query("select public.contact_inbox('', 'unread',0) as value")).rows[0].value.unread,4);
 await pg.query('delete from public.contact_messages where id=$1',[input.submissionId]);
 await pg.exec('reset role');assert.equal((await pg.query('select count(*)::int as n from public.contact_messages')).rows[0].n,4);
 const grants=(await pg.query(`select count(*)::int as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace,lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where n.nspname='public' and a.grantee=0 and a.privilege_type='EXECUTE'`)).rows[0].n;assert.equal(grants,0);
 const definers=(await pg.query("select proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosecdef")).rows;assert(definers.every(f=>f.proconfig.includes('search_path=""')));
 await pg.close();pg=new PGlite(directory);assert.equal((await pg.query('select count(*)::int as n from public.contact_messages')).rows[0].n,4,'Committed messages survive database restart');
 console.log('PASS contact: real SQL migrations, RLS, admin permissions, persistent rate limits, deduplication, validation, notification failure isolation, database restart.');
}finally{await pg.close();assert.equal(path.dirname(realpathSync(directory)),temporaryRoot);assert(path.basename(directory).startsWith('memoir-contact-'));rmSync(directory,{recursive:true,force:true});}
