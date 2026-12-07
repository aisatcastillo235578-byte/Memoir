import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),file=fs.readdirSync('supabase/migrations').find(file=>file.endsWith('_release_permissions.sql')),sql=fs.readFileSync(`supabase/migrations/${file}`,'utf8');
try{
 await db.exec('create role anon; create role authenticated; create table public.retained(id integer primary key); insert into public.retained values(19);');
 await db.exec(sql); // The platform helper need not exist in local installations.
 await db.exec('create function public.rls_auto_enable() returns event_trigger language plpgsql security definer set search_path=pg_catalog as $$begin return; end$$;');
 assert.equal((await db.query("select has_function_privilege('anon','public.rls_auto_enable()','execute') as allowed")).rows[0].allowed,true);
 await db.exec(sql);await db.exec(sql);
 for(const role of ['anon','authenticated'])assert.equal((await db.query(`select has_function_privilege('${role}','public.rls_auto_enable()','execute') as allowed`)).rows[0].allowed,false);
 assert.equal((await db.query("select has_function_privilege(current_user,'public.rls_auto_enable()','execute') as allowed")).rows[0].allowed,true);
 assert.deepEqual((await db.query('select * from public.retained')).rows,[{id:19}]);
 console.log('PASS release permission migration: absent helper, revoked public execution, retained owner execution, idempotency and retained records');
}finally{await db.close();}
