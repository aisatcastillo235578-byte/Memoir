// Opt-in, read-only content/media export using the authorized account and RLS.
// Never use the privileged rate-limit key to read portfolio/private messages.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_TEST_EMAIL:email,SUPABASE_TEST_PASSWORD:password,SUPABASE_TEST_ADMIN_ID:expected}=process.env;
let client,stage='configuration';
try{
 if(!url||!key||!email||!password||!expected)throw Error('Missing private verification configuration');
 client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 stage='administrator verification';const login=await client.auth.signInWithPassword({email,password});
 if(login.error||login.data.user?.id!==expected||(await client.rpc('is_memoir_admin')).data!==true)throw Error('Administrator authorization failed');
 const directory=`.memoir-data/backups/hosted-release-${new Date().toISOString().replaceAll(/[:.]/g,'-')}`;fs.mkdirSync(directory,{recursive:true,mode:0o700});
 const tables={};
 for(const table of ['chapters','projects','reflections','attachments','contact_messages']){
  stage=`export ${table}`;const rows=[];
  const columns=table==='contact_messages'?'id,sender_name,email,message,created_at,is_read,notification_status':'*';
  for(let offset=0;;offset+=1000){const result=await client.from(table).select(columns).order(table==='contact_messages'?'created_at':'id').range(offset,offset+999);if(result.error)throw Error('Read failed');rows.push(...result.data);if(result.data.length<1000)break;}
  fs.writeFileSync(`${directory}/${table}.json`,JSON.stringify(rows),{mode:0o600});tables[table]=rows;
 }
 const files=[];
 for(const record of tables.attachments){
  stage='export private media';const result=await client.storage.from('memoir-private').download(record.storage_path);if(result.error)throw Error('Storage export failed');
  const buffer=Buffer.from(await result.data.arrayBuffer());fs.writeFileSync(`${directory}/${record.id}.bin`,buffer,{mode:0o600});files.push({id:record.id,bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex')});
 }
 const counts=Object.fromEntries(Object.entries(tables).map(([table,rows])=>[table,rows.length]));
 fs.writeFileSync(`${directory}/manifest.json`,JSON.stringify({complete:true,created:new Date().toISOString(),counts,files,note:'PRIVATE application content/media backup via administrator RLS. Auth secrets, session state, rate-limit ledgers and server-only message deduplication fingerprints are intentionally excluded. No hosted content modified.'},null,2),{mode:0o600});
 console.log(JSON.stringify({complete:true,directory,counts,files:files.length}));
}catch{console.error(`Hosted content backup failed during ${stage}. No credential or content values are logged.`);process.exitCode=1;}finally{if(client)await client.auth.signOut({scope:'local'});}
