import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot,paint} from '../helpers/browser.mjs';

const browser=await launchBrowser();
try{
 const page=await newPage(browser,{viewport:{width:390,height:844}});
 let releaseFont,fontRequested;
 const requested=new Promise(resolve=>fontRequested=resolve),release=new Promise(resolve=>releaseFont=resolve);
 await page.route('http://capture.test/',route=>route.fulfill({contentType:'text/html',body:`
  <style>@font-face{font-family:Capture;src:url('/font.woff2')}p{font-family:Capture}</style>
  <p>Font readiness regression</p><canvas width="390" height="844"></canvas>
  <script>
   const gl=document.querySelector('canvas').getContext('webgl2');
   window.frames=0;function draw(){frames++;gl.clearColor(.9,.5,.3,1);gl.clear(gl.COLOR_BUFFER_BIT);requestAnimationFrame(draw)}draw();
  </script>`}));
 await page.route('http://capture.test/font.woff2',async route=>{
  fontRequested();await release;
  await route.fulfill({path:'node_modules/@fontsource/manrope/files/manrope-latin-400-normal.woff2',contentType:'font/woff2'});
 });
 await page.goto('http://capture.test/',{waitUntil:'domcontentloaded'});await requested;
 assert(await page.evaluate(()=>requestAnimationFrame.toString().includes('[native code]')),'Do not replace native RAF');
 const nativeScreenshot=page.screenshot.bind(page);let captures=0;
 page.screenshot=async options=>{
  captures++;const before=await page.evaluate(()=>frames);
  await paint(page); // A capture helper must not freeze the browser frame pump.
  const buffer=await nativeScreenshot(options);
  assert((await page.evaluate(()=>frames))>before,'Native RAF must continue during capture');
  return buffer;
 };
 const pending=screenshot(page,{});
 assert.equal(await page.evaluate(()=>document.fonts.status),'loading');
 assert.equal(captures,0,'Capture must wait for the requested font');releaseFont();
 assert((await pending).length>1000);assert.equal(captures,1);
 const frames=await page.evaluate(()=>frames);await page.waitForFunction(value=>frames>value,frames);
 const rejectedPaths=['artifacts/capture-regression/rejected-a.png','artifacts/capture-regression/rejected-b.png'];
 for(const path of rejectedPaths)await assert.rejects(screenshot(page,{type:'invalid',path}),/type: expected one of/);
 const failures=fs.readdirSync('artifacts').filter(name=>name.startsWith(`capture-failure-${process.pid}-`))
  .map(name=>JSON.parse(fs.readFileSync(`artifacts/${name}`,'utf8')));
 assert.deepEqual(failures.filter(record=>rejectedPaths.includes(record.path)).map(record=>record.path).sort(),rejectedPaths,
  'A diagnostic retry must not overwrite the original failed capture record');
 const resumed=await page.evaluate(()=>frames);await page.waitForFunction(value=>frames>value,resumed);
 await page.evaluate(()=>{const id=requestAnimationFrame(()=>window.cancelledCallbackRan=true);cancelAnimationFrame(id);});
 await paint(page);assert.equal(await page.evaluate(()=>window.cancelledCallbackRan),undefined);
 await page.route('http://capture.test/render-visibility.js',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(new URL('../../src/three/render-visibility.js',import.meta.url),'utf8')}));
 const visibility=await page.evaluate(async()=>{
  const {isRenderVisible}=await import('/render-visibility.js');
  const canvas=document.querySelector('canvas'),host=document.createElement('div');
  document.body.append(host);host.append(canvas);const results=[];
  for(const fallback of [false,true]){
   if(fallback)Object.defineProperty(canvas,'checkVisibility',{value:undefined,configurable:true});
   const check=()=>results.push(isRenderVisible(canvas));
   check();host.style.opacity='0';check();host.style.opacity='0.001';check();
   host.style.opacity='1';host.style.visibility='hidden';check();host.style.visibility='visible';check();
   host.style.display='none';check();host.style.display='block';check();
   canvas.remove();check();host.append(canvas);check();
  }
  return results;
 });
 assert.deepEqual(visibility,[true,false,true,false,true,false,true,false,true,true,false,true,false,true,false,true,false,true],
  'Native and fallback visibility must cull hidden ancestors while retaining partial fades and resuming on reveal');
 console.log('PASS: pending fonts, continuous WebGL capture, native RAF after errors, cancellation, hidden surfaces/partial fades/reveal with native and fallback visibility');
}finally{await browser.close();}
