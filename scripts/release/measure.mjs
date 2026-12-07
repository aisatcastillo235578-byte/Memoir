import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import {createHash} from 'node:crypto';
const label=process.argv[2]||'before',output=`artifacts/release/${label}`;
if(!/^(before|after)$/.test(label))throw Error('Use before or after');
fs.mkdirSync(output,{recursive:true});
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const encodings=new Map();
function item(file){const data=fs.readFileSync(file),sha256=createHash('sha256').update(data).digest('hex');let sizes=encodings.get(sha256);if(!sizes){sizes={bytes:data.length,gzipBytes:gzipSync(data,{level:9}).length,brotliBytes:brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}).length};encodings.set(sha256,sizes);}return {file:file.replaceAll('\\','/'),...sizes,sha256};}
const build=walk('dist').map(item),assets=walk('public').map(item);
const report={label,measuredAt:new Date().toISOString(),note:'Compressed sizes are offline encodings, not measured Vercel transfer sizes. Build includes public assets. No node_modules, private data, local env, Git or development artifacts are counted.',buildBytes:build.reduce((s,f)=>s+f.bytes,0),buildGzipBytes:build.reduce((s,f)=>s+f.gzipBytes,0),javascriptBytes:build.filter(f=>f.file.endsWith('.js')).reduce((s,f)=>s+f.bytes,0),largestJavascriptBytes:Math.max(...build.filter(f=>f.file.endsWith('.js')).map(f=>f.bytes)),publicBytes:assets.reduce((s,f)=>s+f.bytes,0),assets,build};
fs.writeFileSync(`${output}/sizes.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify({label,buildBytes:report.buildBytes,buildGzipBytes:report.buildGzipBytes,javascriptBytes:report.javascriptBytes,largestJavascriptBytes:report.largestJavascriptBytes,publicBytes:report.publicBytes}));
