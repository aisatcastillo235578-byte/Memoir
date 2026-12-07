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
 // Observe context failures without replacing browser scheduling primitives.
 await page.addInitScript(()=>{
  window.__e2eWebglEvents=[];
  for(const type of ['webglcontextlost','webglcontextrestored'])document.addEventListener(type,event=>{
   window.__e2eWebglEvents.push({type,at:performance.now(),canvas:event.target.className});
  },true);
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
 let failure,captureStarted,phase='fonts';
 try{
  // Keep font failures observable: never bypass document.fonts.ready or silently
  // capture fallback glyphs. Mid-animation callers can retain their exact pose.
  await page.waitForFunction(()=>document.fonts.status==='loaded',undefined,{timeout:options.timeout??30000});
  phase='paint';if(paintFrames)await paint(page);
  // Keep Chromium's frame pump alive. Readiness is bounded separately; do not
  // freeze RAF while the compositor is waiting for a new surface frame.
  phase='capture';captureStarted=Date.now();
  return await page.screenshot({...options,timeout:options.timeout??30000});
 }catch(error){
  failure=error;
  let timer;
  try{
   const state=await Promise.race([
    page.evaluate(()=>({
     fonts:document.fonts.status,
     webglEvents:window.__e2eWebglEvents,
     canvases:[...document.querySelectorAll('canvas')].map(canvas=>({
      className:canvas.className,width:canvas.width,height:canvas.height,
      visible:canvas.checkVisibility?.({opacityProperty:true,visibilityProperty:true}),
      bounds:canvas.getBoundingClientRect().toJSON(),
      state:{...canvas.dataset},
     })),
     fontFaces:[...document.fonts].filter(font=>font.status==='loading'||font.status==='error')
      .map(font=>({family:font.family,status:font.status})),
     app:document.querySelector('.app')?.className,
     scene:{...document.querySelector('.world>canvas')?.dataset},
     navigation:{...document.querySelector('.folder-navigation')?.dataset},
    })),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Diagnostic deadline exceeded')),5000);}),
   ]);
   fs.mkdirSync('artifacts',{recursive:true});
   const label=(options.path||'buffer').split(/[\\/]/).pop().replace(/[^a-z0-9._-]/gi,'_');
   fs.writeFileSync(`artifacts/capture-failure-${process.pid}-${label}.json`,JSON.stringify({path:options.path,phase,...state},null,2));
  }catch(diagnosticError){console.error('Capture diagnostic unavailable:',diagnosticError.message);}
  finally{clearTimeout(timer);}
  throw error;
 }finally{
  const result={path:options.path || '(buffer)',elapsedMs:Date.now()-started,status:failure?'failed':'passed',phase,
   readinessMs:captureStarted?captureStarted-started:null,captureMs:captureStarted?Date.now()-captureStarted:null};
  try{
   fs.mkdirSync('artifacts',{recursive:true});
   fs.appendFileSync('artifacts/e2e-captures.jsonl',JSON.stringify(result)+'\n');
  }catch(error){if(!failure)throw error;console.error('Capture timing log unavailable:',error.message);}
  console.log(`Screenshot ${result.path}: ${result.elapsedMs}ms (${result.status})`);
 }
}

export async function failureScreenshot(page,path){
 // A failed diagnostic must never replace the original assertion/timeout.
 try{await screenshot(page,{path,timeout:5000},{paintFrames:false});}
 catch(error){console.error(`Failure screenshot unavailable: ${error.message}`);}
}
