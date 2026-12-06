import {createClient} from '@supabase/supabase-js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {backup} from './backup.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const check=result=>{if(result.error)throw Error('Cloud operation failed: '+result.error.code+'; local data was retained.');return result.data;};
export function loadLegacy(directory){
 const db=new DatabaseSync(path.join(directory,'memoir.sqlite'),{readOnly:true});
 try{return {entries:db.prepare('SELECT * FROM entries ORDER BY position,id').all().map(r=>({...r,draft:JSON.parse(r.draft),published:r.published?JSON.parse(r.published):null})),media:db.prepare('SELECT * FROM media ORDER BY id').all()};}finally{db.close();}
}
export async function migrate({directory=process.env.MEMOIR_DATA_DIR||'.memoir-data',apply=false,url=process.env.VITE_SUPABASE_URL,key=process.env.SUPABASE_MIGRATION_SECRET_KEY,clientFactory=createClient}={}){
 directory=path.resolve(directory);const destination=backup(directory),data=loadLegacy(destination);
 if(!apply)return {backup:destination,entries:data.entries.length,files:data.media.length,mode:'dry-run; no cloud changes'};
 if(!url||!key)throw Error('Set the Supabase URL and a LOCAL migration secret key. Never use this key in frontend code or Vercel.');
 const db=clientFactory(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),bucket=db.storage.from('memoir-private');
 for(const media of data.media){
  const file=media.id+'.webp',bytes=readFileSync(path.join(destination,'uploads',file)),uploaded=await bucket.upload(file,bytes,{contentType:'image/webp',upsert:false});
  if(uploaded.error&&!['409','Duplicate'].includes(String(uploaded.error.statusCode||uploaded.error.code)))check(uploaded);
  const stored=check(await bucket.download(file));if(hash(Buffer.from(await stored.arrayBuffer()))!==hash(bytes))throw Error('Storage verification failed; no local files were changed.');
  check(await db.from('attachments').upsert({id:media.id,storage_path:file,name:'image.webp',mime:'image/webp',bytes:media.bytes,width:media.width,height:media.height,created:media.created},{onConflict:'id',ignoreDuplicates:true}));
 }
 for(const table of ['projects','reflections']){
  const entries=data.entries.filter(e=>(e.kind==='reflection')===(table==='reflections'));
  for(let offset=0;offset<entries.length;offset+=500)check(await db.from(table).upsert(entries.slice(offset,offset+500),{onConflict:'id',ignoreDuplicates:true}));
  const remote=[];for(let offset=0;;offset+=1000){const batch=check(await db.from(table).select('*').order('id').range(offset,offset+999));remote.push(...batch);if(batch.length<1000)break;}
  for(const entry of entries){const found=remote.find(r=>r.id===entry.id);for(const field of ['chapter','kind','position','draft','published','revision'])if(JSON.stringify(canonical(found?.[field]))!==JSON.stringify(canonical(entry[field])))throw Error(`Content verification failed for ${entry.id}/${field}. Local data retained; inspect the cloud record before retrying.`);}
 }
 const report={backup:destination,mode:'verified',entries:data.entries.length,files:data.media.length,verified:new Date().toISOString()};
 writeFileSync(path.join(destination,'supabase-verification.json'),JSON.stringify(report,null,2),{mode:0o600});return report;
}
export function canonical(value){return Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)migrate({apply:process.argv.includes('--apply')}).then(console.log).catch(error=>{console.error(error.message);process.exitCode=1;});
