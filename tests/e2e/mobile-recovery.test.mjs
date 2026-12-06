import assert from 'node:assert/strict';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage} from '../helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../helpers/content.mjs';
const engine=process.env.E2E_ENGINE||'chromium',browser=engine==='webkit'?await webkit.launch({headless:true}):await launchBrowser(),base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
try{
 for(const width of [390,1440]){
  const page=await newPage(browser,{viewport:{width,height:844},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);
  await page.goto(base+'/#/year-1');await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE');
  async function home(){const nav=page.getByRole('navigation',{name:'Main navigation'});if(!await nav.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();await nav.getByRole('button',{name:'Home',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='IDLE');}
  await home();
  const supported=await page.locator('.archive-canvas').evaluate(el=>{const ext=el.getContext('webgl2')?.getExtension('WEBGL_lose_context');if(!ext)return false;window.restoreArchiveContext=()=>ext.restoreContext();ext.loseContext();return true;});
  assert(supported,'Context-loss extension required for this explicit recovery test');
  await page.waitForFunction(()=>document.querySelector('.archive-stage').dataset.contextState==='fallback');
  await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).evaluate(el=>el.click());await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).click();await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='PAGE_ACTIVE');
  await page.evaluate(()=>window.restoreArchiveContext());await page.waitForFunction(()=>document.querySelector('.archive-stage').dataset.contextState==='restored');await home();
  await page.getByRole('button',{name:'Open OJT folder',exact:true}).evaluate(el=>el.click());await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='open');
  const paper=page.locator('.folder-paper');assert.equal(await paper.evaluate(el=>el.style.width),'292px');assert.notEqual(await paper.evaluate(el=>el.style.opacity),'0');
  assert(await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).isVisible());
  const frames=await page.evaluate(async()=>{const canvas=document.querySelector('.world>canvas');if(canvas?.dataset.ready!=='true')return null;const before=canvas.dataset.renderedFrames;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));return {before,after:canvas.dataset.renderedFrames};});
  if(frames)assert.equal(frames.before,frames.after,'Reading mode must not submit hidden room/city passes');
  await page.close();console.log('PASS loss → Canvas fallback → restored WebGL, readable paper, hidden-scene culling',engine,width);
 }
}finally{await browser.close();}
