import assert from 'node:assert/strict';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage} from '../helpers/browser.mjs';
const browser=process.env.E2E_ENGINE==='webkit'?await webkit.launch({headless:true}):await launchBrowser();
try{
 const page=await newPage(browser,{viewport:{width:1000,height:650}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/__pickup-clock',route=>route.fulfill({contentType:'text/html',body:'<style>body{margin:0}.stage,.host{width:1000px;height:650px}.folder-paper{position:absolute}</style><div class="stage"><div class="host"></div></div><article class="folder-paper"><div class="folder-copy">Chapter</div></article>'}));
 await page.goto((process.env.TEST_BASE_URL||'http://127.0.0.1:5173')+'/__pickup-clock');
 await page.evaluate(async()=>{
  const {createFolderScene}=await import('/src/three/folder-scene.js');
  // Use the clock's exact Vite dependency URL, including its cache revision;
  // importing an unversioned URL would create an unrelated GSAP ticker.
  const source=await (await fetch('/src/utils/animation-clock.js')).text();
  const url=source.match(/import gsap from ["']([^"']+)["']/)[1];
  const {default:raw}=await import(url);
  window.pickupProbe={raw,steps:[]};
  pickupProbe.scene=createFolderScene(document.querySelector('.host'),document.querySelector('.folder-paper'),()=>{},{step:step=>pickupProbe.steps.push(step)});
 });
 await page.waitForFunction(()=>pickupProbe.scene.getState().fontsReady);
 const result=await page.evaluate(async()=>{
  const {scene,raw,steps}=pickupProbe;let now=performance.now();
  const original=Object.getOwnPropertyDescriptor(performance,'now');
  Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
  try{
   scene.select(0);raw.ticker.sleep();
   const samples=[];
   // Deliberately sparse presentation ticks, independently of GPU frame speed.
   for(const delta of [400,800,1200,1200]){now+=delta;raw.ticker.tick();raw.ticker.sleep();await new Promise(requestAnimationFrame);const paper=document.querySelector('.folder-paper');samples.push({...scene.getState(),angle:Number(paper.dataset.opening),visibility:getComputedStyle(paper).visibility});}
   const opened=scene.getState();scene.close();raw.ticker.sleep();now+=3500;raw.ticker.tick();raw.ticker.sleep();
   return {samples,opened,closed:scene.getState(),steps};
  }finally{scene.dispose();if(original)Object.defineProperty(performance,'now',original);else delete performance.now;raw.ticker.wake();}
 });
 assert.equal(result.opened.phase,'open',JSON.stringify(result));assert.equal(result.opened.busy,false);
 assert.equal(result.closed.current,-1);assert.equal(result.closed.busy,false);
 assert.deepEqual(result.steps.slice(0,4),['CRANE_TRAVEL','GRABBING','LIFTING','OPENING']);
 assert(result.samples.some(state=>state.animationTime>0),'Deadline diagnostics must see real pickup progress');
 assert(result.samples.some(state=>state.angle>.01&&state.angle<1.5&&state.visibility==='visible'),'Sparse ticks must still present the printed interior before the cover finishes opening');
 assert.deepEqual(errors,[]);
 console.log('PASS: real WebGL folder pickup/open/return with sparse ticks, ordered callbacks and observable progress');
}finally{await browser.close();}
