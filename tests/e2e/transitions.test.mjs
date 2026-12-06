const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
import {launchBrowser,newPage,screenshot,failureScreenshot,stableReader} from '../helpers/browser.mjs';

const browser=await launchBrowser();
const page=await newPage(browser,{viewport:{width:640,height:400}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/__transition-checks',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"><div id="host" style="width:100vw;height:100vh"></div></body></html>'}));

async function loadScene(){
 await page.goto(baseUrl+'/__transition-checks');
 await page.evaluate(async()=>{
  const {createExperience}=await import('/src/three/experience.js');
  const {chapterById}=await import('/src/data/chapters.js');
  const p=window.probe={events:[],samples:[],capture:false,chapterById};
  await new Promise((resolve,reject)=>{
   p.api=createExperience(document.getElementById('host'),{
    initialChapter:chapterById('home'),progress(){},fade(){},monitorClick(){},ready:resolve,error:reject,
    reader:value=>{p.reader=value;p.events.push(['reader',value]);},
    rect:value=>{p.rect=value;},stage:value=>{p.stage=value;p.events.push(['stage',value]);}
   });
  });
  const sample=()=>{
   const c=document.querySelector('canvas');
   if(p.capture&&c?.dataset.cameraPosition)p.samples.push({
   pos:c.dataset.cameraPosition.split(',').map(Number),target:c.dataset.cameraTarget.split(',').map(Number),fov:Number(c.dataset.cameraFov),at:performance.now()
   });
   if(!p.disposed)requestAnimationFrame(sample);
  };sample();
 });
}
const stage=name=>page.waitForFunction(name=>window.probe.stage===name,name,{timeout:30000});
const intent=code=>page.evaluate(code);
const expectedFocusWidth=(width,height)=>{
 const aspect=width/height,homeFov=aspect<1.2?Math.min(60,35+(1.2-aspect)*30):35,focusFov=homeFov*.92;
 return width/1.18*Math.tan(homeFov*Math.PI/360)/Math.tan(focusFov*Math.PI/360);
};

try{
 await loadScene();
 await intent(()=>probe.api.start());
 // Trackpad pinch-to-zoom and touch pinch must scrub the same intro path.
 await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:-70,ctrlKey:true,cancelable:true})));
 await page.waitForFunction(()=>Number(document.querySelector('canvas').dataset.introProgress)>.1);
 await intent(()=>probe.api.scroll(-1));
 await page.waitForFunction(()=>Number(document.querySelector('canvas').dataset.introProgress)===0);
 const touch=await page.context().newCDPSession(page);
 await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:240,y:200,id:1},{x:400,y:200,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:160,y:200,id:1},{x:480,y:200,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(()=>Number(document.querySelector('canvas').dataset.introProgress)>.3);
 await touch.send('Emulation.setTouchEmulationEnabled',{enabled:false});await touch.detach();
 await intent(()=>probe.api.replay());
 await page.waitForTimeout(800);
 assert.equal(await intent(()=>probe.stage),'welcome','Interrupted scroll revived an old intro');
 await intent(()=>{probe.api.start();probe.api.scroll(.2);});
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await intent(()=>probe.stage),'city','Reduced motion must preserve the requested scroll position');
 assert.ok(Number(await page.locator('canvas').getAttribute('data-intro-progress'))<.3);
 await page.emulateMedia({reducedMotion:'no-preference'});
 // CDP can resolve before the media-query change event reaches the scene.
 // Let that event and the resulting camera pose settle before starting motion.
 await intent(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await intent(()=>probe.api.scroll(1));
 try{await stage('room');}catch(error){console.log('INTRO DEBUG',await intent(()=>({stage:probe.stage,events:probe.events,camera:document.querySelector('canvas').dataset.cameraPosition})));throw error;}
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.waitForFunction(()=>document.querySelector('canvas').dataset.cameraPosition&&document.querySelector('canvas').dataset.cameraFov);
 const homePose=await page.evaluate(()=>{const c=document.querySelector('canvas');return {pos:c.dataset.cameraPosition.split(',').map(Number),target:c.dataset.cameraTarget.split(',').map(Number),fov:Number(c.dataset.cameraFov)};});
 await intent(()=>{probe.capture=true;probe.started=performance.now();probe.api.choose(probe.chapterById('year-1'));probe.api.choose(probe.chapterById('year-1'));});
 await stage('reader');
 const motion=await intent(()=>({samples:probe.samples,started:probe.started}));
 assert.equal(await intent(()=>probe.events.filter(event=>event[0]==='stage'&&event[1]==='switching').length),1,'Repeated entry must not restart the camera');
 const first=motion.samples[0],last=motion.samples.at(-1);
 const progress=(value,start,end)=>{
  const delta=end.map((v,i)=>v-start[i]);
  return delta.reduce((sum,v,i)=>sum+(value[i]-start[i])*v,0)/delta.reduce((sum,v)=>sum+v*v,0);
 };
 const moving=motion.samples.filter(s=>progress(s.pos,first.pos,last.pos)>.01);
 assert.ok(moving.length>2,'Expected intermediate camera frames');
 assert.ok(Math.abs(last.fov-first.fov)>1,'Monitor focus should ease the lens as the camera approaches');
 // Use pose samples rather than wall-clock deadlines: shader compilation can stall a CPU browser.
 assert.ok(moving.length>motion.samples.length/2,'Most approach frames should contain camera movement');
 for(const sample of moving){
  assert.ok(Math.abs(progress(sample.pos,first.pos,last.pos)-progress(sample.target,first.target,last.target))<.02,'Camera position and target must use the same eased progress');
  assert.ok(Math.abs(progress(sample.pos,first.pos,last.pos)-(sample.fov-first.fov)/(last.fov-first.fov))<.03,'Lens and camera pose must share one eased progress');
 }

 await intent(()=>{probe.capture=false;probe.api.back();});await stage('room');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const homeAgain=await page.evaluate(()=>{const c=document.querySelector('canvas');return {pos:c.dataset.cameraPosition.split(',').map(Number),target:c.dataset.cameraTarget.split(',').map(Number),fov:Number(c.dataset.cameraFov)};});
 assert.ok(homePose.pos.every((value,i)=>Math.abs(value-homeAgain.pos[i])<.002),'Exit must restore the room camera position');
 assert.ok(homePose.target.every((value,i)=>Math.abs(value-homeAgain.target[i])<.002),'Exit must restore the room camera aim');
 assert.ok(Math.abs(homePose.fov-homeAgain.fov)<.01,'Exit must restore the room lens');

 // A return interrupted by a different chapter must never report the stale room state.
 await intent(()=>{probe.api.choose(probe.chapterById('year-2'));probe.events=[];});
 await stage('reader');
 await intent(()=>probe.api.back());
 await page.waitForTimeout(150);
 await intent(()=>{probe.api.choose(probe.chapterById('year-2'));probe.events=[];});
 await page.setViewportSize({width:390,height:844});
 const resizedFocusWidth=expectedFocusWidth(390,844);
 await stage('reader');await page.waitForFunction(width=>Math.abs(probe.rect.width-width)<3,resizedFocusWidth);
 const resized=await intent(()=>({events:probe.events,rect:probe.rect}));
 assert.equal(resized.events.filter(e=>e[0]==='stage'&&e[1]==='reader').length,1);
 assert.equal(resized.events.some(e=>e[0]==='stage'&&e[1]==='room'),false,'Cancelled return callback fired');
 assert.ok(Math.abs(resized.rect.width-resizedFocusWidth)<3,'Zoom endpoint must fit the resized viewport');

 await intent(()=>probe.api.fullView(true));await page.waitForTimeout(100);
 await intent(()=>probe.api.fullView(false));await page.waitForTimeout(100);
 await intent(()=>{probe.api.fullView(true);probe.api.back();probe.api.replay();probe.events=[];});
 await page.waitForTimeout(2400);
 assert.deepEqual(await intent(()=>({stage:probe.stage,reader:probe.reader,events:probe.events})),{stage:'welcome',reader:false,events:[]});

 // Turning reduced motion on mid-approach resolves the current intent immediately.
 await intent(()=>probe.api.choose(probe.chapterById('year-1')));
 await page.emulateMedia({reducedMotion:'reduce'});await stage('reader');
 const immediate=await intent(()=>{probe.api.fullView(true);probe.api.fullView(false);probe.api.back();return {stage:probe.stage,reader:probe.reader};});
 assert.deepEqual(immediate,{stage:'room',reader:false});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await intent(()=>{probe.api.choose(probe.chapterById('year-1'));probe.api.dispose();probe.disposed=true;probe.events=[];});
 await page.waitForTimeout(2400);
 assert.deepEqual(await intent(()=>probe.events),[],'Disposed scene emitted a stale callback');
 assert.equal(await page.locator('canvas').count(),0);

 await page.emulateMedia({reducedMotion:'reduce'});await loadScene();
 assert.equal(await intent(()=>{probe.api.start();return probe.stage;}),'city');
 assert.equal(await intent(()=>{probe.api.scroll(1);return probe.stage;}),'room');
 assert.equal(await intent(()=>{probe.api.choose(probe.chapterById('year-1'));return probe.stage;}),'reader');
 await intent(()=>{probe.api.dispose();probe.disposed=true;});

 // Exercise the React reader as well as the scene controller: animated layouts
 // must survive rapid toggles, Escape, and switches to the non-3D reader.
 await page.setViewportSize({width:1440,height:900});
 await page.goto(baseUrl+'/#/year-1');
 await page.getByRole('article',{name:'Where it all began'}).waitFor({timeout:45000});
 await page.waitForFunction(()=>document.querySelector('.world > canvas')?.dataset.introProgress==='0.0000',undefined,{timeout:60000});
 await page.locator('.journey-page').getByRole('button',{name:'Zoom Out',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='IDLE',undefined,{timeout:45000});
 await page.getByRole('button',{name:'3D view',exact:true}).click();
 await page.locator('.app.reader-open:not(.reading-mode)').waitFor();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.getByRole('article').waitFor();
 await page.waitForFunction(()=>{const r=document.querySelector('.reader');return r&&getComputedStyle(r).opacity==='1';});
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 // ResizeObserver and CSS3D projection must reach the focused endpoint before
 // recording the width that interrupted zooms are required to restore.
 await page.waitForFunction(()=>{
  const camera=document.querySelector('.world > canvas'),aspect=innerWidth/innerHeight;
  const homeFov=aspect<1.2?Math.min(60,35+(1.2-aspect)*30):35,focusFov=Number(camera.dataset.cameraFov);
  const width=innerWidth/1.18*Math.tan(homeFov*Math.PI/360)/Math.tan(focusFov*Math.PI/360);
  return Math.abs(document.querySelector('.reader').getBoundingClientRect().width-width)<3;
 });
 await stableReader(page);
 const normalMobileWidth=(await page.locator('.reader').boundingBox()).width;
 await page.getByRole('button',{name:'Full view',exact:true}).click();
 assert.ok((await page.locator('.reader').boundingBox()).width<=390);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.getByRole('button',{name:'Back to monitor',exact:true}).evaluate(b=>b.click());
 await page.waitForTimeout(150);
 await page.getByRole('button',{name:'Full view',exact:true}).evaluate(b=>b.click());
 await page.waitForTimeout(150);await page.keyboard.press('Escape');
 // The page is projected onto the monitor, including on mobile. Wait for the
 // camera endpoint instead of the old viewport-sized overlay.
 await page.waitForFunction(width=>{
  const reader=document.querySelector('.reader');if(!reader||reader.classList.contains('reader-expanded'))return false;
  const box=reader.getBoundingClientRect();return Math.abs(box.width-width)<3&&box.x>=0;
 },normalMobileWidth,{timeout:30000});
 assert.equal(await page.locator('.reader-expanded').count(),0);
 const box=await page.locator('.reader').boundingBox();
 assert.ok(Math.abs(box.width-normalMobileWidth)<3&&box.x>=0,'Interrupted zoom left stale sizing');
 await screenshot(page,{path:'artifacts/smoke/transitions-mobile.png'});
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'Reading mode',exact:true}).click();
 await page.getByRole('button',{name:'3D view',exact:true}).waitFor();
 await page.getByRole('button',{name:'3D view',exact:true}).click();
 await page.locator('.app.reader-open:not(.reading-mode)').waitFor();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const normalDesktopWidth=(await page.locator('.reader').boundingBox()).width;
 await page.getByRole('button',{name:'Full view',exact:true}).click();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(width=>document.querySelector('.reader').getBoundingClientRect().width>width*1.05,normalDesktopWidth,{timeout:30000});
 const fullBox=await page.locator('.reader').boundingBox();
 assert.ok(fullBox.width>normalDesktopWidth*1.05&&fullBox.width<=1440,'Reduced motion must finish the monitor zoom');
 await screenshot(page,{path:'artifacts/smoke/transitions-full-view.png'});
 await page.getByRole('button',{name:'Room',exact:true}).click();
 await page.locator('.room-landing').waitFor();
 await page.getByRole('article').waitFor();
 await page.waitForFunction(width=>document.querySelector('.reader').getBoundingClientRect().width<width*.9,fullBox.width);
 assert.ok((await page.locator('.reader').boundingBox()).width<fullBox.width,'Room must retain the live page at the smaller monitor size');
 assert.deepEqual(errors,[]);
 console.log('PASS: synchronized camera, overlapping gesture, interrupted navigation/full view, resize, live/initial reduced motion, disposal, projected page sizing, reading mode');
}catch(error){
 console.error('TRANSITION DEBUG',await page.evaluate(()=>{
  const reader=document.querySelector('.reader'),box=reader?.getBoundingClientRect();
  const canvas=document.querySelector('canvas'),probe=window.probe;
  return {viewport:[innerWidth,innerHeight],reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,stage:probe?.stage,events:probe?.events,camera:canvas?.dataset,reader:reader?.className,box:box?.toJSON(),style:reader?.getAttribute('style'),transform:reader&&getComputedStyle(reader).transform};
 }));
 await failureScreenshot(page,'artifacts/smoke/transition-failure.png');throw error;
}finally{await browser.close();}
