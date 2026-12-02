import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,scanText,sensitivePath,scanStaged} from './scan-secrets.mjs';
const git=args=>spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:128*1024*1024});
const repo=git(['rev-parse','--show-toplevel']);
if(repo.status!==0||path.resolve(repo.stdout.trim()).toLowerCase()!==path.resolve(root).toLowerCase()){
 console.log(JSON.stringify({repository:false,history:'not available',staged:'not available',remoteSettings:'not inspected'},null,2));
}else{
 const checked=args=>{const result=git(args);if(result.status!==0)throw new Error('Git security inspection failed; no credential content is printed.');return result.stdout;};
 const tracked=checked(['ls-files','-z']).split('\0').filter(Boolean),ignored=checked(['ls-files','-ci','--exclude-standard','-z']).split('\0').filter(Boolean),untracked=checked(['ls-files','--others','--exclude-standard','-z']).split('\0').filter(Boolean);
 const shallowHistory=checked(['rev-parse','--is-shallow-repository']).trim()==='true';
 const findings=tracked.filter(sensitivePath).map(file=>({file,rule:'sensitive-tracked-path'}));
 const objects=git(['rev-list','--objects','--all']);if(objects.status!==0)throw new Error('Git history enumeration failed.');
 let blobs=0,commitOrTagObjects=0;for(const line of objects.stdout.split('\n').filter(Boolean)){
  const space=line.indexOf(' '),id=space<0?line:line.slice(0,space),file=space<0?'historical-object':line.slice(space+1);
  const type=checked(['cat-file','-t',id]).trim();if(!['blob','commit','tag'].includes(type))continue;
  const data=git(['cat-file',type,id]);if(data.status!==0)throw new Error('History object inspection failed.');if(type==='blob')blobs++;else commitOrTagObjects++;
  findings.push(...scanText(data.stdout,file));
 }
 const report={repository:true,trackedFiles:tracked.length,untrackedFiles:untracked.length,ignoredButTracked:ignored,shallowHistory,historyBlobs:blobs,commitOrTagObjects,findings,staged:scanStaged()};
 console.log(JSON.stringify(report,null,2));if(shallowHistory||findings.length||ignored.length||report.staged.findings.length)process.exitCode=1;
}
// Verify lockfile registries/integrity, plus inventory install hooks without running them.
const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'));
const packages=Object.entries(lock.packages).filter(([name])=>name);
const bad=packages.filter(([,entry])=>!entry.integrity||!entry.resolved?.startsWith('https://registry.npmjs.org/'));
console.log(JSON.stringify({lockfilePackages:packages.length,nonRegistryOrMissingIntegrity:bad.map(([name])=>name),installHooks:packages.filter(([,entry])=>entry.hasInstallScript).map(([name])=>name),deprecated:packages.filter(([,entry])=>entry.deprecated).map(([name])=>name)},null,2));
if(bad.length)process.exitCode=1;
