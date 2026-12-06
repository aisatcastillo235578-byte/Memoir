import assert from 'node:assert/strict';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage} from '../helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../helpers/content.mjs';
const engine=process.env.E2E_ENGINE||'chromium',browser=engine==='webkit'?await webkit.launch({headless:true}):await launchBrowser(),base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
try{
 const page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);
 // Exercise graceful no-WebGL reading alongside direct routing; actual WebGL
 // entry, motion and context restoration retain their separate full suites.
 await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};});
 await page.route('**/api/contact/challenge',route=>route.fulfill({status:503,json:{error:'Contact service unavailable in this route fixture'}}));
 for(const [id,title]of [['year-1','1st Year'],['year-2','2nd Year'],['year-3','3rd Year'],['year-4','4thYear'],['ojt','OJT'],['about','A little about me.'],['contact','Contact'],['reflection',null]]){
  await page.goto(`${base}/${id}?memoirDebug=1`);
  await page.waitForFunction(id=>document.querySelector('.journey-page')?.dataset.chapterId===id&&document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE',id);
  const heading=page.locator('.journey-page h1');assert(await heading.isVisible());if(title)assert.equal(await heading.textContent(),title);
  assert.equal(new URL(page.url()).hash,'#/'+id);assert.equal(new URL(page.url()).search,'?memoirDebug=1');
 }
 console.log('PASS direct public URLs mount their actual chapter on first load, preserve query/hash, and remain readable without WebGL:',engine);
}finally{await browser.close();}
