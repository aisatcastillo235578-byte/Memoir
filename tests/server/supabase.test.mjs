import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {openStore} from '../../server/store.mjs';
import {migrate,canonical,loadLegacy} from '../../scripts/migration/supabase.mjs';
import {cleanContent,contentReferences,publicColumns} from '../../server/supabase-api.mjs';
import {verifyIntegrity} from '../../scripts/migration/verify-hosted.mjs';

const pg=new PGlite(),admin='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',session='33333333-3333-4333-8333-333333333333',project='a'.repeat(32),image='b'.repeat(32);
try{
 // Actual PostgreSQL runs the shipped migration. Only Supabase-owned Auth /
 // Storage schemas and JWT helpers are fixtures; table policies are unmodified.
 await pg.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
 create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key,user_id uuid references auth.users);
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema public,auth,storage to anon,authenticated,service_role; grant execute on function auth.uid(),auth.jwt() to anon,authenticated;
 -- Model explicit hosted default grants as well as PostgreSQL's PUBLIC default.
 alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id integer generated always as identity,bucket_id text,name text);
 alter table storage.objects enable row level security; grant select,insert,update,delete on storage.objects to anon,authenticated; grant usage on all sequences in schema storage to authenticated;`);
 await pg.exec(readFileSync('supabase/migrations/20261205133323_archive.sql','utf8'));
 await pg.query('insert into auth.users values ($1),($2)',[admin,other]);await pg.query('insert into auth.sessions values($1,$2)',[session,admin]);await pg.query('insert into public.administrators(user_id) values($1)',[admin]);
 async function role(name,user=null,sid=session){await pg.exec('reset role');await pg.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(user?{sub:user,session_id:sid,user_metadata:{admin:true}}:{})]);await pg.exec('set role '+name);}
 async function assertBudgetBoundary(){
  for(const [name,uid] of [['anon',null],['authenticated',other],['authenticated',admin]]){
   await role(name,uid);
   await assert.rejects(pg.query('select public.consume_login_budget($1)',['e'.repeat(64)]),/permission denied/);
   await assert.rejects(pg.query('select * from public.login_attempts'),/permission denied/);
   await assert.rejects(pg.query("insert into public.login_attempts values($1,1,now())",['e'.repeat(64)]),/permission denied/);
  }
  await pg.exec('reset role');
  assert.equal((await pg.query("select count(*)::int as n from public.login_attempts where key=$1",['e'.repeat(64)])).rows[0].n,0,'Rejected RPCs must not mutate the budget');
  const grants=(await pg.query(`select p.proname,r.rolname,has_function_privilege(r.oid,p.oid,'EXECUTE') as allowed
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join pg_roles r
   where n.nspname='public' and r.rolname in ('anon','authenticated','service_role')`)).rows;
  const allowed={consume_login_budget:['service_role'],is_memoir_admin:['authenticated'],mediapublished:['anon'],reorder_archive:['authenticated'],revise_archive:[]};
  for(const g of grants)if(g.proname in allowed)assert.equal(g.allowed,allowed[g.proname].includes(g.rolname),g.proname+' '+g.rolname);
  const definers=(await pg.query("select proname,proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosecdef order by proname")).rows;
  assert.deepEqual(definers.map(f=>f.proname),['consume_login_budget','is_memoir_admin','mediapublished']);
  assert(definers.every(f=>f.proconfig.includes('search_path=""')),'Every SECURITY DEFINER must use an empty search_path');
  assert.equal((await pg.query(`select count(*)::int as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace,
   lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
   where n.nspname='public' and acl.grantee=0 and acl.privilege_type='EXECUTE'`)).rows[0].n,0,'No public function may retain PUBLIC EXECUTE');
 }
 await assertBudgetBoundary();
 const draft={title:'Private draft',images:[image],reflection:[{type:'paragraph',text:'Private reflection'}]},published={title:'Published snapshot',images:[image],reflection:[]};
 await role('authenticated',admin);assert.equal((await pg.query('select public.is_memoir_admin() as ok')).rows[0].ok,true);
 await pg.query('insert into public.projects(id,chapter,kind,position,draft) values($1,$2,$3,0,$4)',[project,'year-1','project',JSON.stringify(draft)]);
 await pg.query('insert into public.attachments(id,storage_path,name,mime,bytes) values($1,$2,$3,$4,123)',[image,image+'.webp','image.webp','image/webp']);
 await pg.query("insert into storage.objects(bucket_id,name) values('memoir-private',$1)",[image+'.webp']);
 await role('anon');assert.equal((await pg.query('select '+publicColumns+' from public.projects')).rows.length,0);
 assert.equal((await pg.query('select * from public.attachments')).rows.length,0);assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
 await assert.rejects(pg.query('select draft from public.projects'),/permission denied/);
 await assert.rejects(pg.query("insert into public.projects(id,chapter,kind,position,draft) values($1,'year-1','project',0,'{}')",['c'.repeat(32)]),/permission denied/);
 await role('authenticated',other);assert.equal((await pg.query('select public.is_memoir_admin() as ok')).rows[0].ok,false);assert.equal((await pg.query('select * from public.projects')).rows.length,0);
 await assert.rejects(pg.query("insert into storage.objects(bucket_id,name) values('memoir-private','unauthorized.webp')"),/row-level security/);
 assert.equal((await pg.query("delete from storage.objects returning name")).rows.length,0);
 assert.equal((await pg.query("update storage.objects set name='stolen.webp' returning name")).rows.length,0);
 await assert.rejects(pg.query('select public.reorder_archive($1,$2,$3)',['year-1','project',[project]]),{code:'42501'});
 await assert.rejects(pg.query("update public.administrators set user_id=$1",[other]),/permission denied/);
 await assert.rejects(pg.query("insert into public.projects(id,chapter,kind,position,draft) values($1,'year-1','project',0,'{}')",['c'.repeat(32)]),/row-level security/);
 await role('authenticated',admin);await pg.query('update public.projects set published=$1 where id=$2',[JSON.stringify(published),project]);
 await role('anon');const records=(await pg.query('select '+publicColumns+' from public.projects')).rows;assert.equal(records.length,1);assert.equal(records[0].published.title,'Published snapshot');assert.equal(records[0].draft,undefined);
 await assert.rejects(pg.query('select * from public.projects'),/permission denied/);assert.equal((await pg.query('select * from storage.objects')).rows.length,1);
 await assert.rejects(pg.query("insert into storage.objects(bucket_id,name) values('memoir-private','anon.webp')"),/permission denied|row-level security/);
 assert.equal((await pg.query('delete from storage.objects returning name')).rows.length,0,'Anonymous DELETE must not affect any Storage object');
 assert.equal((await pg.query('select * from storage.objects')).rows.length,1,'Published file must survive the anonymous delete attempt');
 // New draft edits cannot leak through the public snapshot or attachments policy.
 await role('authenticated',admin);await pg.query("update public.projects set draft='{}' where id=$1",[project]);await role('anon');assert.equal((await pg.query('select published from public.projects')).rows[0].published.title,'Published snapshot');
 await role('authenticated',admin);const revision=(await pg.query('select revision from public.projects')).rows[0].revision;
 assert.equal((await pg.query('update public.projects set draft=$1 where id=$2 and revision=$3 returning id',[JSON.stringify(draft),project,revision-1])).rows.length,0);
 await pg.query('select public.reorder_archive($1,$2,$3)',['year-1','project',[project]]);
 await assert.rejects(pg.query('select public.reorder_archive($1,$2,$3)',['year-1','project',[project,project]]),/Invalid order/);
 await pg.query('update public.projects set published=null where id=$1',[project]);await role('anon');assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
 await role('service_role');
 assert.equal((await pg.query("select public.consume_login_budget('invalid') as ok")).rows[0].ok,false);
 for(let i=0;i<10;i++)assert.equal((await pg.query('select public.consume_login_budget($1) as ok',['d'.repeat(64)])).rows[0].ok,true);
 assert.equal((await pg.query('select public.consume_login_budget($1) as ok',['d'.repeat(64)])).rows[0].ok,false);
 // The follow-up also repairs already-granted hosted permissions, without data loss.
 await pg.exec('reset role');await pg.exec('grant execute on all functions in schema public to public,anon,authenticated,service_role; grant select on public.login_attempts to public;');
 await pg.exec(readFileSync('supabase/migrations/20261205133335_function_permissions.sql','utf8'));
 await assertBudgetBoundary();
 await role('service_role');assert.equal((await pg.query('select public.consume_login_budget($1) as ok',['d'.repeat(64)])).rows[0].ok,false,'Permission upgrade must preserve existing budget counters');
 await pg.exec('reset role');await pg.exec(readFileSync('supabase/migrations/20261205133335_function_permissions.sql','utf8'));await assertBudgetBoundary();
 await pg.exec('reset role');await pg.query('delete from auth.sessions where id=$1',[session]);await role('authenticated',admin);assert.equal((await pg.query('select public.is_memoir_admin() as ok')).rows[0].ok,false,'Revoked sessions must fail even with an unexpired access token');
 assert.equal((await pg.query('select * from public.projects')).rows.length,0);
 await pg.exec('reset role');assert.equal((await pg.query("select public from storage.buckets where id='memoir-private'")).rows[0].public,false);
 const policies=(await pg.query("select tablename,rowsecurity from pg_tables where schemaname='public'")).rows;assert(policies.every(p=>p.rowsecurity),'Every exposed table must enable RLS');
 assert.throws(()=>cleanContent('project',{attachments:['../../secret']}));assert.deepEqual(contentReferences(cleanContent('project',{images:[image],attachments:[project]})),[image,project]);
 console.log('PASS: actual PostgreSQL migration, public/draft column isolation, non-admin denial, spoofed metadata, private storage policies, snapshot isolation, stale revisions, atomic ordering, revocation, shared login budget');
}finally{await pg.close();}

const directory=mkdtempSync(path.join(tmpdir(),'memoir-migration-'));
try{
 const bytes=Buffer.from('test-only-webp-copy-fixture'),created=new Date().toISOString();
 const store=openStore(directory);store.db.prepare('insert into entries(id,chapter,kind,position,draft,published,revision,updated) values(?,?,?,?,?,?,?,?)').run(project,'year-1','project',4,JSON.stringify({title:'Draft',images:[image]}),JSON.stringify({title:'Public',images:[image]}),3,created);store.db.prepare('insert into media values(?,?,?,?,?)').run(image,10,10,bytes.length,created);writeFileSync(path.join(directory,'uploads',image+'.webp'),bytes);store.close();
 const before=readFileSync(path.join(directory,'memoir.sqlite')),dry=await migrate({directory});assert.equal(dry.mode,'dry-run; no cloud changes');assert.equal(dry.entries,1);assert.equal(Buffer.compare(before,readFileSync(path.join(directory,'memoir.sqlite'))),0);assert.deepEqual(loadLegacy(dry.backup),loadLegacy(directory),'VACUUM snapshot must preserve every content and media record');
 const imported={},objects=new Map();const factory=()=>({storage:{from(){return {async upload(name,data){objects.set(name,data);return {data:{}};},async download(name){return {data:new Blob([objects.get(name)])};}};}},from(name){return {async upsert(rows){imported[name]=rows;return {data:null};},select(){return {order(){return this;},async range(a,b){return {data:(imported[name]||[]).slice(a,b+1)};}};}};}});
 const result=await migrate({directory,apply:true,url:'https://example.test',key:'local-test-placeholder',clientFactory:factory});assert.equal(result.mode,'verified');assert.equal(imported.projects[0].position,4);assert.equal(imported.projects[0].revision,3);assert.equal(imported.projects[0].draft.title,'Draft');assert.equal(imported.projects[0].published.title,'Public');assert.deepEqual(canonical({b:1,a:2}),{a:2,b:1});
 const integrityDb={from(name){return {select(){return this;},order(){return this;},async range(a,b){const rows=Array.isArray(imported[name])?imported[name]:imported[name]?[imported[name]]:[];return {data:rows.slice(a,b+1)};}};},storage:factory().storage};
 assert.deepEqual(await verifyIntegrity(integrityDb,directory),{entries:1,files:1,extraHostedEntries:0});
 imported.projects[0].draft={title:'Changed'};
 await assert.rejects(verifyIntegrity(integrityDb,directory),/Imported entry fields match local source/);
 assert.equal(objects.get(image+'.webp').compare(bytes),0);assert.equal(imported.attachments.id,image);
 const corruptFactory=()=>({...factory(),storage:{from(){return {async upload(){return {data:{}};},async download(){return {data:new Blob(['corrupted'])};}};}}});
 await assert.rejects(migrate({directory,apply:true,url:'https://example.test',key:'local-test-placeholder',clientFactory:corruptFactory}),/Storage verification failed/);
 assert.equal(Buffer.compare(before,readFileSync(path.join(directory,'memoir.sqlite'))),0);
 console.log('PASS: private backup, read-only migration dry-run, stable IDs/order/revisions and separate snapshots, verification receipt, legacy data retained');
}finally{assert(path.resolve(directory).startsWith(path.resolve(tmpdir())+path.sep+'memoir-migration-'));rmSync(directory,{recursive:true,force:true});}
