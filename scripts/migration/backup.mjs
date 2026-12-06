import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,cpSync,writeFileSync,existsSync,chmodSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes} from 'node:crypto';

export function backup(directory=process.env.MEMOIR_DATA_DIR||'.memoir-data'){
 const root=path.resolve(directory),file=path.join(root,'memoir.sqlite');
 if(!existsSync(file))throw Error('No legacy database found; nothing was changed.');
 const destination=path.join(root,'backups',new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex'));
 mkdirSync(destination,{recursive:true,mode:0o700});
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  const snapshot=path.join(destination,'memoir.sqlite');
  db.exec(`VACUUM INTO '${snapshot.replaceAll("'","''")}'`);chmodSync(snapshot,0o600);
  cpSync(path.join(root,'uploads'),path.join(destination,'uploads'),{recursive:true});
  writeFileSync(path.join(destination,'manifest.json'),JSON.stringify({created:new Date().toISOString(),entries:db.prepare('SELECT count(*) AS n FROM entries').get().n,media:db.prepare('SELECT count(*) AS n FROM media').get().n,note:'Private backup includes authentication records. Do not publish.'},null,2),{mode:0o600});
 }finally{db.close();}
 return destination;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)console.log('Private backup created:',backup());
