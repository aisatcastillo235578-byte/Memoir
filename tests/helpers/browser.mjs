import {chromium} from 'playwright-core';
import fs from 'node:fs';

// CI uses the Chromium revision installed by this exact playwright-core version.
// Local developers can continue using Chrome, or opt into managed Chromium.
export async function launchBrowser(){
 const executablePath=process.env.CHROME_PATH || (process.env.CI || process.env.E2E_MANAGED_BROWSER ? undefined :
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync));
 const browser=await chromium.launch({executablePath,headless:true,args:[
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
 ]});
 console.log(`Browser: ${browser.version()} (${process.platform}, software WebGL)`);
 return browser;
}

export function renderScale(fallback=.5){
 const scale=Number(process.env.E2E_DPR || process.env.SMOKE_DPR || fallback);
 if(!Number.isFinite(scale)||scale<=0||scale>2)throw Error('E2E_DPR must be greater than 0 and at most 2');
 return scale;
}

export async function preparePage(page){
 // CSS animation disabling does not stop Three.js/GSAP RAF loops. Gate only
 // the screenshot interval, after paint, without touching production code,
 // timers, scene state, WebGL settings, or the interaction observation windows.
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
  let paused=false,next=0;
  const pending=new Map();
  const schedule=(id,task)=>{task.native=raf(time=>{
   if(!pending.has(id)||paused)return;
   pending.delete(id);task.callback(time);
  });};
  window.requestAnimationFrame=callback=>{
   const id=++next,task={callback,native:0};pending.set(id,task);
   if(!paused)schedule(id,task);return id;
  };
  window.cancelAnimationFrame=id=>{const task=pending.get(id);if(task){cancel(task.native);pending.delete(id);}};
  window.__e2eCapture={
   pause(){paused=true;for(const task of pending.values())cancel(task.native);},
   resume(){if(!paused)return;paused=false;for(const [id,task] of pending)schedule(id,task);},
  };
 });
 return page;
}

export async function newPage(browser,options={}){
 return preparePage(await browser.newPage({...options,deviceScaleFactor:renderScale(options.deviceScaleFactor)}));
}

export async function paint(page){
 const ready=await page.waitForFunction(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))),undefined,{timeout:30000});
 await ready.dispose();
}

// Poll actual layout/pose endpoints rather than guessing a GSAP duration.
export async function stableReader(page){
 await page.evaluate(()=>delete window.__e2eReaderPose);
 await page.waitForFunction(()=>{
  const canvas=document.querySelector('.world > canvas'),reader=document.querySelector('.reader');
  if(!reader||!canvas?.dataset.cameraPosition)return false;
  const box=reader.getBoundingClientRect();
  const signature=[canvas.dataset.cameraPosition,canvas.dataset.cameraTarget,box.x.toFixed(2),box.y.toFixed(2),box.width.toFixed(2),box.height.toFixed(2),getComputedStyle(reader).opacity].join('|');
  const previous=window.__e2eReaderPose;
  window.__e2eReaderPose={signature,count:previous?.signature===signature?previous.count+1:0};
  return window.__e2eReaderPose.count>=3;
 },undefined,{timeout:45000});
}

export async function screenshot(page,options,{paintFrames=true}={}){
 const started=Date.now();
 let failure,phase='fonts',paused=false;
 try{
  // Keep font failures observable: never bypass document.fonts.ready or silently
  // capture fallback glyphs. Mid-animation callers can retain their exact pose.
  await page.waitForFunction(()=>document.fonts.status==='loaded',undefined,{timeout:options.timeout??30000});
  phase='paint';if(paintFrames)await paint(page);
  await page.evaluate(()=>{
   if(!window.__e2eCapture)throw Error('Screenshot page was not prepared');
   window.__e2eCapture.pause();
  });
  paused=true;phase='capture';
  // Allow software raster/compositor work to drain with no new RAF submissions.
  // Keep the normal 30-second capture limit; readiness is handled separately.
  return await page.screenshot({...options,timeout:options.timeout??30000});
 }catch(error){
  failure=error;
  let timer;
  try{
   const state=await Promise.race([
    page.evaluate(()=>({
     fonts:document.fonts.status,
     fontFaces:[...document.fonts].filter(font=>font.status==='loading'||font.status==='error')
      .map(font=>({family:font.family,status:font.status})),
     app:document.querySelector('.app')?.className,
     scene:{...document.querySelector('.world>canvas')?.dataset},
     navigation:{...document.querySelector('.folder-navigation')?.dataset},
    })),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Diagnostic deadline exceeded')),5000);}),
   ]);
   fs.mkdirSync('artifacts',{recursive:true});
   fs.writeFileSync(`artifacts/capture-failure-${process.pid}.json`,JSON.stringify({path:options.path,phase,...state},null,2));
  }catch(diagnosticError){console.error('Capture diagnostic unavailable:',diagnosticError.message);}
  finally{clearTimeout(timer);}
  throw error;
 }finally{
  try{if(paused)await page.evaluate(()=>window.__e2eCapture?.resume());}
  catch(error){if(!failure)throw error;console.error('Could not resume a failed capture:',error.message);}
  const result={path:options.path || '(buffer)',elapsedMs:Date.now()-started,status:failure?'failed':'passed',phase};
  fs.mkdirSync('artifacts',{recursive:true});
  fs.appendFileSync('artifacts/e2e-captures.jsonl',JSON.stringify(result)+'\n');
  console.log(`Screenshot ${result.path}: ${result.elapsedMs}ms (${result.status})`);
 }
}

export async function failureScreenshot(page,path){
 // A failed diagnostic must never replace the original assertion/timeout.
 try{await screenshot(page,{path,timeout:5000},{paintFrames:false});}
 catch(error){console.error(`Failure screenshot unavailable: ${error.message}`);}
}
