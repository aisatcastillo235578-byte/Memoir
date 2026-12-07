import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const root=fileURLToPath(new URL('../../',import.meta.url));
const rules=[
 ['private-key',/-----BEGIN (?:[A-Z ]* )?PRIVATE KEY-----/g],
 ['github-token',/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b/g],
 ['aws-access-id',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
 ['supabase-secret',/\bsb_secret_[A-Za-z0-9_-]{16,}\b/g],
 ['provider-key',/\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{25,}|AIza[A-Za-z0-9_-]{30,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/g],
 ['credential-url',/\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s/:"'<>]+:[^\s/@"'<>]+@/g],
 ['jwt',/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g],
 ['assigned-secret',/\b(?:[\w-]*[_-])?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|database[_-]?url|authorization)\b["']?\s*(?::|=(?!=))\s*["']([^"'\r\n]{8,})["']/gi],
 ['env-secret',/^\s*(?:export\s+)?(?:[\w-]*[_-])?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|database[_-]?url|authorization)\s*=([^\r\n]{8,})$/gim],
];
export function scanText(text,file){
 const findings=[];
 for(const [rule,regex] of rules){regex.lastIndex=0;for(const match of text.matchAll(regex)){
  if(['assigned-secret','env-secret'].includes(rule)&&/^(?:your[-_ ]|example|placeholder|change[-_ ]?me|test[-_ ]|process\.|import\.|https?:\/\/your-)|^\$\{|^<|^\*+$/.test(match[1].replace(/^["']/,'').trim()))continue;
  findings.push({file,rule,line:text.slice(0,match.index).split('\n').length});
 }}return findings;
}
export function sensitivePath(file){
 // Versioned schema migrations are source code, not database dumps. They still
 // pass through the complete text/secret scan, including in Git history.
 if(/^supabase\/migrations\/\d+_[a-z0-9_]+\.sql$/.test(file))return false;
 return /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.netrc|credentials(?:\..*)?|id_(?:rsa|ed25519)|[^/]+\.(?:pem|key|pfx|p12|sql|sqlite3?|db|dump|log))$/i.test(file)&&!file.endsWith('.env.example');
}
function textOf(data,file){
 if(file.endsWith('.gz')){try{return zlib.gunzipSync(data).toString('utf8');}catch{return '';}}
 if(file.endsWith('.glb'))return data.subarray(20,20+data.readUInt32LE(12)).toString('utf8');
 return data.toString('utf8');
}
export function scanWorkspace(){
 const findings=[],counts={files:0,symlinksSkipped:0};
 function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(['node_modules','.git'].includes(entry.name))continue;
  const full=path.join(dir,entry.name),file=path.relative(root,full).split(path.sep).join('/');
  if(entry.isSymbolicLink()){counts.symlinksSkipped++;continue;}
  if(entry.isDirectory())walk(full);else if(entry.isFile()){counts.files++;findings.push(...scanText(textOf(fs.readFileSync(full),file),file));}
 }}walk(root);return {mode:'workspace',...counts,findings};
}
function git(args,options={}){const result=spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:128*1024*1024,...options});if(result.status!==0)throw new Error('Git inspection failed; no credential content is printed.');return result.stdout;}
export function scanStaged(){
 const files=git(['diff','--cached','--name-only','--diff-filter=ACMR','-z']).split('\0').filter(Boolean),findings=[];
 for(const file of files){if(sensitivePath(file))findings.push({file,rule:'sensitive-staged-path',line:1});const data=git(['show',`:${file}`],{encoding:'buffer'});findings.push(...scanText(textOf(data,file),file));}
 return {mode:'staged',files:files.length,findings};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const result=process.argv.includes('--staged')?scanStaged():scanWorkspace();console.log(JSON.stringify(result,null,2));if(result.findings.length)process.exitCode=1;}
 catch{console.error('Secret scan could not finish. Check file access and Git initialization. No credential values are logged.');process.exitCode=2;}
}
