import assert from 'node:assert/strict';
import fs from 'node:fs';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage,screenshot} from '../helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../helpers/content.mjs';

const engine=process.env.E2E_ENGINE||'chromium',base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
const browser=engine==='webkit'?await webkit.launch({headless:true}):await launchBrowser();
const errors=[],results=[],folderNames=['1ST YEAR','2ND YEAR','3RD YEAR','4TH YEAR','OJT'];
const widths=[320,360,375,390,393,414,430,768,1024,1280,1440];
fs.mkdirSync('artifacts/mobile-adaptive',{recursive:true});
const page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});
page.on('pageerror',e=>errors.push(e.message));await useEmptyPublishedArchive(page);
await page.route('**/api/contact/challenge',route=>route.fulfill({status:503,json:{error:'Test fixture: mail service unavailable'}}));
async function settled(id){await page.waitForFunction(id=>{const n=document.querySelector('.folder-navigation');return n?.dataset.navigationState===(id==='home'?'IDLE':'PAGE_ACTIVE')&&n.dataset.destination===id;},id,{timeout:60000});}
async function nav(id){const labels={home:'Home','year-1':'1st Year','year-2':'2nd Year','year-3':'3rd Year','year-4':'4th Year',ojt:'OJT',about:'About',contact:'Contact'};const menu=page.getByRole('navigation',{name:'Main navigation'});if(!await menu.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();await menu.getByRole('button',{name:labels[id],exact:true}).click();await settled(id);}
async function fits(label){assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth),label+' body overflow');assert(await page.locator('.journey-page').evaluate(el=>el.hidden||el.scrollWidth<=el.clientWidth),label+' page overflow');}
try{
 await page.goto(base+'/?memoirDebug=1#/year-1');await settled('year-1');
 for(const [i,width]of widths.entries()){
  const height=width<500?i%2?740:844:900;await page.setViewportSize({width,height});
  for(const id of ['year-1','year-2','year-3','year-4','ojt','about','contact']){await nav(id);await fits(`${engine} ${width} ${id}`);assert(await page.locator('.journey-page h1').isVisible());assert.equal(await page.locator('.journey-page').evaluate(el=>getComputedStyle(el).opacity),'1');}
  for(const theme of ['day','night']){const current=await page.locator('.app').getAttribute('data-theme');if(current!==theme)await page.getByRole('button',{name:`Switch to ${theme} mode`}).click();await nav('year-1');await fits(`${width} ${theme}`);}
  await nav('home');await fits(`${width} home`);
  if(width===390||width===1440)await screenshot(page,{path:`artifacts/mobile-adaptive/${engine}-home-${width}.png`});
  const name=folderNames[i%5];await page.getByRole('button',{name:`Open ${name} folder`,exact:true}).evaluate(el=>el.click());await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='open');
  const mobile=page.locator('.mobile-folder-preview');if(await mobile.count()){
   assert.equal(await mobile.locator('p').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),14);
   for(const name of ['View Folder','Zoom Out']){const button=mobile.getByRole('button',{name,exact:true});await button.scrollIntoViewIfNeeded();const rect=await button.boundingBox();assert(rect&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width+1&&rect.y>=0&&rect.y+rect.height<=height+1,JSON.stringify({width,name,rect}));}
  }
  if(width===390||width===1440)await screenshot(page,{path:`artifacts/mobile-adaptive/${engine}-preview-${width}.png`});
  await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).click();await settled(['year-1','year-2','year-3','year-4','ojt'][i%5]);await fits(`${width} entered`);
  results.push({width,height,chapters:7,themes:['day','night'],preview:true});console.log('PASS',engine,width,height);
 }
 for(const width of [320,390,1440]){await page.setViewportSize({width,height:844});await page.goto(base+'/?memoirDebug=1#/reflection');await settled('reflection');assert(await page.locator('.journey-page h1').isVisible());await fits('Reflection '+width);}
 // Toolbar-sized heights, orientation changes, rapid intent and browser back.
 for(const [width,height]of [[844,390],[740,360],[1024,600],[390,650]]){await page.setViewportSize({width,height});await nav('year-2');await fits(`landscape ${width}`);await nav('home');if(width<1024){await page.getByRole('button',{name:'Open 3RD YEAR folder',exact:true}).evaluate(el=>el.click());await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='open');const card=page.locator('.mobile-folder-preview');assert(await card.isVisible());const button=card.getByRole('button',{name:'View Folder',exact:true});await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();assert(box.y+box.height<=height+1,'Landscape preview button clipped');await button.click();await settled('year-3');await nav('home');}}
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 await nav('year-1');await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'2nd Year',exact:true}).click();
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'About',exact:true}).click();await settled('about');assert(await page.locator('.journey-page h1').isVisible());
 await page.goBack();await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE');assert(await page.locator('.journey-page h1').isVisible());
 assert.equal(await page.locator('.folder-navigation').getAttribute('data-transition-recovery'),null,'Normal transitions must not depend on recovery: '+await page.locator('.folder-navigation').getAttribute('data-transition-recovery-reason'));
 // Context loss must replace the lost canvas with usable archive controls.
 await page.emulateMedia({reducedMotion:'reduce'});await nav('home');const contextLoss=await page.locator('.archive-canvas').first().evaluate(el=>{const gl=el.getContext('webgl2');const extension=gl?.getExtension('WEBGL_lose_context');if(!extension)return false;extension.loseContext();return true;});
 if(contextLoss){await page.waitForFunction(()=>document.querySelector('.archive-stage')?.dataset.contextState==='fallback');await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).evaluate(el=>el.click());await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).click();await settled('year-1');assert(await page.locator('.journey-page h1').isVisible());}
 await page.route('**/api/admin/**',route=>{const name=new URL(route.request().url()).pathname.slice(11);return route.fulfill({json:name==='session'?{email:'responsive@example.test',csrf:'fixture',backend:'supabase'}:name==='content'?{entries:[],media:[]}:{messages:[],total:0,unread:0}});});
 await page.goto(base+'/admin/login');await page.getByRole('heading',{name:'1st Year',exact:true}).waitFor();await page.getByRole('button',{name:'Messages',exact:true}).click();
 for(const width of widths){await page.setViewportSize({width,height:740});assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth),'Inbox overflow '+width);if(width<=760)assert.equal(await page.getByLabel('Search messages').evaluate(el=>getComputedStyle(el).fontSize),'16px');}
 assert.deepEqual(errors,[]);fs.writeFileSync(`artifacts/mobile-adaptive/${engine}-results.json`,JSON.stringify({engine,emulated:true,hardwareFPSMeasured:false,results,contextLoss,errors},null,2));
 console.log('PASS mobile adaptive matrix, orientations, rapid intent, back, context recovery:',engine);
}catch(e){const panel=page.locator('[data-memoir-diagnostics]');if(await panel.count()){await panel.evaluate(el=>el.open=true);await panel.getByRole('button',{name:'Refresh report',exact:true}).click();fs.writeFileSync(`artifacts/mobile-adaptive/${engine}-failure.json`,await panel.locator('pre').textContent());}await screenshot(page,{path:`artifacts/mobile-adaptive/${engine}-failure.png`}).catch(()=>{});throw e;}finally{await browser.close();}
