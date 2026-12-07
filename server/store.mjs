import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,chmodSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function openStore(directory=process.env.MEMOIR_DATA_DIR||'.memoir-data'){
 directory=path.resolve(directory);
 const project=fileURLToPath(new URL('../',import.meta.url)),relative=path.relative(project,directory);
 if(!relative||(relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative)&&relative!=='.memoir-data'&&!relative.startsWith('.memoir-data'+path.sep)))throw Error('Keep storage in .memoir-data or outside the project. Never place it in public, src, or dist.');
 mkdirSync(directory,{recursive:true,mode:0o700});
 mkdirSync(path.join(directory,'uploads'),{recursive:true,mode:0o700});
 const db=new DatabaseSync(path.join(directory,'memoir.sqlite'));
 chmodSync(path.join(directory,'memoir.sqlite'),0o600);
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY CHECK(id=1),email TEXT NOT NULL,password TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,csrf TEXT NOT NULL,created INTEGER NOT NULL,seen INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY,count INTEGER NOT NULL,until INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,chapter TEXT NOT NULL,kind TEXT NOT NULL,position INTEGER NOT NULL,draft TEXT NOT NULL,published TEXT,revision INTEGER NOT NULL DEFAULT 1,updated TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,width INTEGER NOT NULL,height INTEGER NOT NULL,bytes INTEGER NOT NULL,created TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS entries_order ON entries(chapter,kind,position);`);
 return {db,directory,close:()=>db.close()};
}
