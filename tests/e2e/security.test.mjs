import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {securityHeaders,productionHeaders,metaPolicy} from '../../config/security-headers.js';

const url='http://127.0.0.1:4317',output='artifacts/security';fs.mkdirSync(output,{recursive:true});
assert(fs.existsSync('dist/index.html'),'Run npm run build first');
assert(fs.readFileSync('dist/index.html','utf8').includes('Content-Security-Policy'));
assert(!fs.readdirSync('dist/assets').some(file=>file.endsWith('.map')),'Public JS source maps must stay disabled');
for(const [name,value] of Object.entries(productionHeaders))assert(fs.readFileSync('dist/_headers','utf8').includes(`${name}: ${value}`));
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--configLoader','runner','--host','127.0.0.1','--port','4317','--strictPort'],{stdio:'ignore',windowsHide:true});
let browser;
try{
 let ready=false;for(let i=0;i<120;i++){if(server.exitCode!==null)throw new Error('Isolated preview could not start (port 4317 must be free)');try{ready=(await fetch(url)).ok;}catch{}if(ready)break;await delay(250);}assert(ready,'Preview did not start');
 const response=await fetch(url);for(const [name,value] of Object.entries(securityHeaders))assert.equal(response.headers.get(name),value);
 assert(!response.headers.get('set-cookie'));
 for(const privatePath of ['/.env','/.git/config','/src/App.jsx','/package.json','/artifacts/security/repository.json']){
  const res=await fetch(url+privatePath),body=await res.text();
  assert(res.status>=400||res.headers.get('content-type')?.includes('text/html'),'Private path must not serve a project file');
  assert(!body.includes('createExperience')&&!body.includes('devDependencies'),'Project source/configuration leaked');
 }
 const executablePath=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(file=>fs.existsSync(file));assert(executablePath,'Set CHROME_PATH');
 browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1000,height:650},deviceScaleFactor:.5,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});page.on('request',request=>requests.push(request.url()));
 await page.goto(url);await page.waitForFunction(()=>document.querySelector('.get-started')&&!document.querySelector('.get-started').disabled,undefined,{timeout:120000});
 assert.equal(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),metaPolicy);
 await page.getByRole('button',{name:'Switch to day mode',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.world>canvas')?.dataset.daylight==='1.000');
 await page.getByRole('button',{name:'Switch to night mode',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.world>canvas')?.dataset.daylight==='0.000');
 await page.getByRole('button',{name:'Get Started',exact:true}).click();for(let i=0;i<9;i++)await page.getByRole('button',{name:'Please scroll',exact:true}).click();await page.locator('.room-landing').waitFor();
 await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='FOLDER_PREVIEW');
 await page.getByRole('button',{name:'View Folder',exact:true}).focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE');
 await page.locator('nav[aria-label="Main navigation"]').getByRole('button',{name:'2nd Year',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE'&&document.querySelector('.folder-navigation')?.dataset.destination==='year-2');
 await page.screenshot({path:`${output}/production-desktop.png`});
 await page.setViewportSize({width:390,height:844});assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));
 await page.reload();await page.waitForFunction(()=>document.querySelector('.world>canvas')?.dataset.daylight==='0.000',undefined,{timeout:120000});
 assert.equal(await page.locator('.journey-page h1').textContent(),'2nd Year');await page.screenshot({path:`${output}/production-mobile.png`});
 assert.deepEqual(await context.cookies(),[]);assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['btc-theme']);assert.equal(await page.evaluate(()=>sessionStorage.length),0);
 assert(!requests.some(request=>!request.startsWith(url)&&!request.startsWith('blob:')&&!request.startsWith('data:')),'Unexpected external runtime request');
 if(errors.length)console.error('Unexpected errors by directive:',errors.map(message=>message.match(/(?:font-src|connect-src|script-src|style-src|img-src)/)?.[0]||'runtime'));
 assert.equal(errors.length,0,'Unexpected runtime/CSP error before attack probes');
 const attacks=await page.evaluate(async()=>{
  window.__securityProbe=false;const violations=[];document.addEventListener('securitypolicyviolation',e=>violations.push(e.violatedDirective));
  const script=document.createElement('script');script.textContent='window.__securityProbe=true';document.head.append(script);
  let connectBlocked=false;try{await fetch('https://blocked.example.invalid/probe');}catch{connectBlocked=true;}
  await new Promise(resolve=>setTimeout(resolve,100));return {executed:window.__securityProbe,connectBlocked,violations};
 });assert.equal(attacks.executed,false);assert(attacks.connectBlocked);assert(attacks.violations.some(value=>value.startsWith('script-src')));assert(attacks.violations.includes('connect-src'));
 const report={productionHeaders:true,metaCsp:true,noPublicSourceMaps:true,privatePathsProtected:true,webglAndFolders:true,themeAndMobileReload:true,unexpectedRuntimeErrors:0,cookies:0,storageKeys:['btc-theme'],externalRuntimeRequests:0,inlineScriptBlocked:true,externalConnectionBlocked:true};
 fs.writeFileSync(`${output}/production-checks.json`,JSON.stringify(report,null,2));console.log('PASS: production headers/CSP, injection/connection blocking, private paths, no cookies/trackers, WebGL, Day/Night, folder navigation, mobile and reload');
}finally{await browser?.close();server.kill();}
