import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {MODEL_URLS} from '../../src/config/assets.js';

const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(import.meta.url);
const walk=folder=>fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(folder,entry.name)):[path.join(folder,entry.name)]);
const files=[...walk(path.join(root,'src')),...walk(path.join(root,'tests'))];
let references=0;
for(const file of files.filter(file=>/\.(jsx?|mjs|css)$/.test(file))){
 const text=fs.readFileSync(file,'utf8');
 // Includes static imports and literal dynamic imports in browser fixtures.
 const imports=[...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"]([^'"]+)['"]/g)].map(match=>match[1]);
 const sourceUrls=[...text.matchAll(/['"](\/src\/[^'"?]+)['"]/g)].map(match=>match[1]);
 for(const specifier of new Set([...imports,...sourceUrls])){
  if(specifier.startsWith('node:'))continue;
  if(specifier.startsWith('.')||specifier.startsWith('/src/')){
   const resolved=specifier.startsWith('/src/')?path.join(root,specifier.slice(1)):path.resolve(path.dirname(file),specifier);
   assert(fs.existsSync(resolved),`Broken reference in ${path.relative(root,file)}: ${specifier}`);
  }else if(!specifier.startsWith('/'))assert.doesNotThrow(()=>require.resolve(specifier),`Missing dependency: ${specifier}`);
  references++;
 }
}
for(const url of Object.values(MODEL_URLS)){
 assert(url.startsWith('/assets/models/'));
 assert(fs.existsSync(path.join(root,'public',url)),`Missing public model: ${url}`);
}
const publicFiles=walk(path.join(root,'public'));
assert(!publicFiles.some(file=>/\.(env|pem|key|pfx)$|[\\/]\.env(?:\.|$)/i.test(file)),'Private configuration must not enter public assets');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(html.includes('src="/src/main.jsx"'));
assert(fs.existsSync(path.join(root,'public/favicon.svg')));
console.log(`PASS: ${references} imports/fixture references, model URLs, Vite entry, favicon and public configuration boundary`);
