import fs from 'node:fs';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {execFileSync} from 'node:child_process';
import {scanText,sensitivePath} from '../security/scan-secrets.mjs';
const privateValues=new Set();
for(const file of ['.env.local','.env.supabase-setup.local','.env.supabase-check.local'])if(fs.existsSync(file)){
 for(const [name,value]of Object.entries(parseEnv(fs.readFileSync(file,'utf8'))))if(!name.startsWith('VITE_')&&/(?:KEY|SECRET|PASSWORD)$/.test(name)&&value.length>=8)privateValues.add(value);
}
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean),findings=[];
for(const file of files){if(!fs.existsSync(file))continue;if(sensitivePath(file))findings.push({file,rule:'private-file-in-release'});const data=fs.readFileSync(file),text=file.endsWith('.glb')?data.subarray(20,20+data.readUInt32LE(12)).toString():data.toString();findings.push(...scanText(text,file));for(const value of privateValues)if(data.includes(Buffer.from(value)))findings.push({file,rule:'actual-private-credential'});}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const output=walk('dist');
for(const file of output){const data=fs.readFileSync(file);for(const value of privateValues)if(data.includes(Buffer.from(value)))findings.push({file,rule:'actual-private-credential-in-build'});}
const report={releaseFiles:files.length,buildFiles:output.length,privateValuesChecked:privateValues.size,findings};
fs.mkdirSync('artifacts/release',{recursive:true});fs.writeFileSync('artifacts/release/output-security.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(findings.length)process.exitCode=1;
