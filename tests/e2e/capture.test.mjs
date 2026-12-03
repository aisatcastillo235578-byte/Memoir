import assert from 'node:assert/strict';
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
 const nativeScreenshot=page.screenshot.bind(page);let captures=0;
 page.screenshot=async options=>{
  captures++;const before=await page.evaluate(()=>frames);
  const buffer=await nativeScreenshot(options);
  assert.equal(await page.evaluate(()=>frames),before,'RAF producers must remain fenced during capture');
  return buffer;
 };
 const pending=screenshot(page,{});
 assert.equal(await page.evaluate(()=>document.fonts.status),'loading');
 assert.equal(captures,0,'Capture must wait for the requested font');releaseFont();
 assert((await pending).length>1000);assert.equal(captures,1);
 const frames=await page.evaluate(()=>frames);await page.waitForFunction(value=>frames>value,frames);
 await assert.rejects(screenshot(page,{type:'invalid'}),/type: expected one of/);
 const resumed=await page.evaluate(()=>frames);await page.waitForFunction(value=>frames>value,resumed);
 await page.evaluate(()=>{const id=requestAnimationFrame(()=>window.cancelledCallbackRan=true);cancelAnimationFrame(id);});
 await paint(page);assert.equal(await page.evaluate(()=>window.cancelledCallbackRan),undefined);
 console.log('PASS: pending fonts wait, continuous WebGL capture, RAF restoration on success/failure, cancelled callbacks');
}finally{await browser.close();}
