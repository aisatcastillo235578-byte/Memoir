import assert from 'node:assert/strict';
import fs from 'node:fs';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage,screenshot,failureScreenshot} from '../helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../helpers/content.mjs';
import {chapterDesigns} from '../../src/data/figma-design.js';
const engine=process.env.E2E_ENGINE||'chromium',base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
const browser=engine==='webkit'?await webkit.launch({headless:true}):await launchBrowser();
const page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],observations=[];
// WebKit reports its native ResizeObserver delivery-loop notice during the
// existing city/monitor resize. Retain it in artifacts; do not treat it as an
// application exception or use it to waive any navigation/paint assertion.
page.on('pageerror',error=>{observations.push(error.message);if(!error.message.startsWith('ResizeObserver loop'))errors.push(error.message);});
await useEmptyPublishedArchive(page);fs.mkdirSync('artifacts/chapter-entry',{recursive:true});
async function state(value){await page.waitForFunction(value=>document.querySelector('.folder-navigation')?.dataset.navigationState===value,value,{timeout:30000});}
async function home(){const nav=page.getByRole('navigation',{name:'Main navigation'});if(!await nav.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();await nav.getByRole('button',{name:'Home',exact:true}).click();await state('IDLE');}
async function preview(name){await page.getByRole('button',{name:`Open ${name} folder`,exact:true}).evaluate(el=>el.click());await state('FOLDER_PREVIEW');}
async function view(){await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).click();await state('PAGE_ACTIVE');}
async function painted(selector,text){
 const el=page.locator('.journey-page').locator(selector).first();assert.equal(await el.textContent(),text);await el.scrollIntoViewIfNeeded();
 assert(await el.isVisible());
 assert(await el.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);let visible=true;for(let p=el;p;p=p.parentElement){const s=getComputedStyle(p);if(p.hidden||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)visible=false;}return visible&&!!hit&&(el===hit||el.contains(hit));}),`${selector} must actually paint above monitor/transition layers`);
}
try{
 await page.goto(base+'/?memoirDebug=1');
 await page.getByRole('button',{name:'Get Started',exact:true}).click({timeout:120000});
 for(let i=0;i<9;i++)await page.getByRole('button',{name:'Please scroll',exact:true}).click();await page.locator('.room-landing').waitFor();
 await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('button',{name:'Open monitor',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.monitor-overlay')&&document.querySelector('.monitor-surface').getAttribute('aria-busy')==='false');
 for(const [name,id]of [['2ND YEAR','year-2'],['1ST YEAR','year-1'],['ABOUT ME','about']]){
  await preview(name);await view();
  await painted('h1',id==='about'?'A little about me.':chapterDesigns[id].title);
  if(chapterDesigns[id])await painted('.editorial-intro',chapterDesigns[id].intro);
  assert.equal(await page.locator('.folder-page-morph').evaluate(el=>el.hidden),true);
  assert.equal(await page.locator('.folder-navigation').getAttribute('data-transition-recovery'),null);
  await screenshot(page,{path:`artifacts/chapter-entry/${engine}-${id}.png`});
  if(id==='year-2'){
   const baseline=await page.addStyleTag({content:'.editorial-viewport{z-index:12!important}'});
   assert(await page.locator('.journey-page h1').isVisible(),'Old DOM-only assertion wrongly passes');
   assert(await page.locator('.journey-page h1').evaluate(el=>{const r=el.getBoundingClientRect();return !!document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('.monitor-surface');}),'Old layer order recreates the real blank orange container');
   await screenshot(page,{path:`artifacts/chapter-entry/${engine}-old-stack-reproduced.png`});await baseline.evaluate(el=>el.remove());
  }
  await home();
 }
 // Recreate the exact old stack order. DOM visibility alone incorrectly passes,
 // but runtime occlusion validation must recover to the requested readable page.
 const oldStack=await page.addStyleTag({content:'.editorial-viewport{z-index:12!important}'});
 await preview('2ND YEAR');await view();
 assert.equal(await page.locator('.folder-navigation').getAttribute('data-transition-recovery'),'Error');
 assert(await page.locator('.app').evaluate(el=>el.classList.contains('reading-mode')));
 await painted('h1','2nd Year');await painted('.editorial-intro',chapterDesigns['year-2'].intro);await oldStack.evaluate(el=>el.remove());await home();
 // Drop only the morph's completion by pausing its real GSAP tween. The
 // foreground liveness deadline must terminate the wait and keep the chapter.
 await page.evaluate(async()=>{
  // Vite may retain a timestamped dependency after local hot updates. Intercept
  // the controller's actual clock instance, not a second unversioned module.
  const source=await (await fetch('/src/navigation/folder-navigation.js')).text();
  const url=source.match(/import gsap from ["']([^"']+)["']/)[1];
  const clock=(await import(url)).default,original=clock.to;
  window.entryClockPaused=false;window.restoreEntryClock=()=>{clock.to=original;};
  clock.to=(target,vars,...rest)=>{const tween=original(target,vars,...rest);if(Object.hasOwn(vars,'progress')){tween.paused(true);window.entryClockPaused=true;}return tween;};
 });
 await preview('2ND YEAR');await view();await painted('h1','2nd Year');await painted('.editorial-intro',chapterDesigns['year-2'].intro);
 assert.equal(await page.locator('.folder-navigation').getAttribute('data-transition-recovery'),'NavigationDeadline');
 assert(await page.evaluate(()=>entryClockPaused),'Recovery fixture must pause the actual controller tween');
 await page.evaluate(()=>window.restoreEntryClock());
 // Diagnostics are local and usable on a phone without opening DevTools.
 const panel=page.locator('[data-memoir-diagnostics]');await panel.locator('summary').click();
 await page.waitForFunction(()=>document.querySelector('[data-memoir-diagnostics] pre')?.textContent.includes('monitor-chapter-layer-20261206-1'));
 assert((await panel.locator('pre').textContent()).includes('monitor-chapter-layer-20261206-1'));
 assert((await panel.locator('pre').textContent()).includes('Navigation stalled: paper-morph'));
 fs.writeFileSync(`artifacts/chapter-entry/${engine}-navigation.json`,await panel.locator('pre').textContent());
 assert.deepEqual(errors,[]);
 fs.writeFileSync(`artifacts/chapter-entry/${engine}-observations.json`,JSON.stringify({engine,emulated:true,realIPhoneTested:false,observations},null,2));
 console.log('PASS',engine,'actual monitor → previews → painted chapter titles/descriptions; covering-layer and stalled-callback recovery; opt-in phone diagnostics');
}catch(error){await failureScreenshot(page,`artifacts/chapter-entry/${engine}-failure.png`);const panel=page.locator('[data-memoir-diagnostics]');if(await panel.count()){await panel.evaluate(el=>el.open=true);await panel.getByRole('button',{name:'Refresh report',exact:true}).click();fs.writeFileSync(`artifacts/chapter-entry/${engine}-failure.json`,await panel.locator('pre').textContent());}console.log(await page.locator('.folder-navigation').evaluate(el=>({...el.dataset})));throw error;}finally{await browser.close();}
