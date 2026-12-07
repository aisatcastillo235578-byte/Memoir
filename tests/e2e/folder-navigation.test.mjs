const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot,failureScreenshot} from '../helpers/browser.mjs';
fs.mkdirSync('artifacts/folder-navigation',{recursive:true});
const browser=await launchBrowser();
const page=await newPage(browser,{viewport:{width:1200,height:800},hasTouch:true});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});
const fixture=`<!doctype html><html><body style="margin:0;font-family:Manrope;background:#E27657;color:#25314B"><div id="root"></div><script type="module">
 import React from '/node_modules/.vite/deps/react.js';import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';import FolderNavigation from '/src/components/archive/FolderNavigation.jsx';import {chapters} from '/src/data/chapters.js';import ChapterPage from '/src/pages/ChapterPage.jsx';
 if(location.search.includes('gallery')){chapters.find(c=>c.id==='year-1').archive.projects=[1,2,3,4].map(i=>({id:'test-'+i,title:'Layout fixture '+i,description:'Test-only content for the responsive gallery.',technologies:['React','Three.js'],url:'https://example.com',images:[{src:'/favicon.svg',alt:'Gallery layout test'}]}));}
 const e=React.createElement,initialId=location.hash.replace(/^#\\/?/,'')||'home';window.probe={events:[],commits:[]};document.addEventListener('archive-navigation',event=>probe.events.push(event.detail));
 function App(){const [request,setRequest]=React.useState({id:initialId,serial:0}),[active,setActive]=React.useState(initialId);const go=id=>setRequest(old=>({id,serial:old.serial+1,mode:'push'}));window.probe.go=go;
 if(location.search.includes('gallery'))return e('div',{className:'journey-page'},e(ChapterPage,{chapter:chapters.find(c=>c.id==='year-1'),onNavigate:go}));
 return e('main',{'data-theme':'day'},e('nav',{'aria-label':'Main navigation',style:{height:60,display:'flex',gap:8,alignItems:'center'}},chapters.map(c=>e('button',{key:c.id,'aria-current':active===c.id?'page':undefined,onClick:()=>go(c.id)},c.label))),e('div',{className:'reader',style:{height:'calc(100dvh - 60px)',position:'relative'}},e('div',{className:'article-body navigation-body',style:{height:'100%'}},e(FolderNavigation,{initialId,request,onNavigate:go,onReading(){},onCommit:value=>{setActive(value.id);probe.commits.push(value);}}))));}
 const mount=document.getElementById('root'),reactRoot=ReactDOM.createRoot(mount);reactRoot.render(e(App));probe.unmount=()=>reactRoot.unmount();if(location.search.includes('deferred')){mount.style.display='none';setTimeout(()=>probe.go('home'),60);setTimeout(()=>mount.style.display='',180);}</script></body></html>`;
await page.route('**/__folder-navigation-checks*',route=>route.fulfill({contentType:'text/html',body:fixture}));
// Published API fixtures keep layout/navigation assertions independent of private drafts.
await page.route('**/api/content',route=>route.fulfill({json:{chapters:{
 'year-1':{projects:page.url().includes('gallery')?[1,2,3,4].map(i=>({id:'test-'+i,title:'Layout fixture '+i,description:'Test-only content for the responsive gallery.',technologies:['React','Three.js'],url:'https://example.com',images:[{src:'/favicon.svg',alt:'Gallery layout test'}]})):[],memories:[],reflections:[]},
 'year-4':{projects:[{id:'baseline-fixture',title:'Baseline research project',description:'Published test fixture.',images:[]}],memories:[],reflections:[]}
}}}));
const settled=async(state,id)=>{await page.waitForFunction(({state,id})=>{const root=document.querySelector('.folder-navigation');return root?.dataset.navigationState===state&&(!id||root.dataset.destination===id);},{state,id},{timeout:45000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const nav=id=>page.evaluate(id=>probe.go(id),id);
try{
 await page.goto(baseUrl+'/__folder-navigation-checks');await settled('IDLE');await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>{
  window.continuity=[];
  function sample(){
   const root=document.querySelector('.folder-navigation'),paper=document.querySelector('.folder-paper'),surface=document.querySelector('.folder-page-morph'),page=document.querySelector('.journey-page');
   if(!root)return;
   const angle=Number(paper?.dataset.opening||0);
   if((angle>.01&&angle<1.5)||surface&&!surface.hidden){
    const copy=surface?.querySelector('.folder-copy');
    continuity.push({phase:root.dataset.navigationState,angle,paperVisible:getComputedStyle(paper).visibility,clip:paper.style.clipPath,printed:!!paper.querySelector('h2')?.textContent,
     morph:surface&&!surface.hidden,progress:Number(surface?.dataset.progress),preview:copy?.textContent,previewClip:copy?.style.clipPath,pageClip:page.style.clipPath,previewOpacity:copy?Number(copy.style.opacity):0,pageOpacity:Number(page.style.opacity),sameTransform:page.style.transform===surface?.style.transform});
   }
   requestAnimationFrame(sample);
  }requestAnimationFrame(sample);
 });
 await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('FOLDER_PREVIEW');
 const originalCanvas=await page.evaluate(()=>{window.originalCanvas=document.querySelector('.archive-canvas');return true;});assert(originalCanvas);
 await page.getByRole('button',{name:'View Folder',exact:true}).click();await settled('PAGE_ACTIVE','year-1');
 const entrySamples=await page.evaluate(()=>continuity);
 assert(entrySamples.some(s=>s.angle>.01&&s.angle<1.5&&s.paperVisible==='visible'&&s.printed),'Printed content must be visible while the cover is still opening');
 assert(entrySamples.some(s=>s.morph&&s.progress>.05&&s.progress<.65&&s.preview?.includes('1st Year')&&s.preview?.includes('Journey')),'Early expansion must carry the existing preview, not a blank panel');
 assert(entrySamples.filter(s=>s.morph).every(s=>s.sameTransform&&s.previewOpacity+s.pageOpacity>=.99),'Paper and destination must share a transform and continuous content coverage');
 assert(entrySamples.filter(s=>s.morph).every(s=>[0,1].includes(s.previewOpacity)&&[0,1].includes(s.pageOpacity)&&s.previewOpacity+s.pageOpacity===1&&!s.previewClip&&!s.pageClip),'Every morph frame must have exactly one complete, unspliced ink layout');
 assert.equal(await page.locator('.journey-page h1').textContent(),'1st Year');assert(await page.locator('.journey-page').evaluate(el=>el.scrollHeight>el.clientHeight));
 const paper=await page.locator('.journey-page').boundingBox();assert.equal(paper.x,0);assert.equal(paper.width,1200);assert.equal(paper.y,72);
 assert.equal(await page.locator('.journey-page').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 237, 225)');
 await screenshot(page,{path:'artifacts/folder-navigation/year-one.png'});
 await page.locator('.journey-page').evaluate(el=>el.scrollTop=el.scrollHeight);const header=await page.locator('nav[aria-label="Main navigation"]').boundingBox();
 await nav('year-2');
 await page.waitForFunction(()=>{const surface=document.querySelector('.folder-page-morph');return !surface.hidden&&+surface.dataset.progress>.15&&+surface.dataset.progress<.55;},undefined,{timeout:45000});
 const stall=await page.evaluate(async()=>{const surface=document.querySelector('.folder-page-morph'),before=+surface.dataset.progress,start=performance.now();while(performance.now()-start<350){}await new Promise(resolve=>requestAnimationFrame(resolve));return {before,after:+surface.dataset.progress};});
 // power2.inOut has a maximum slope of 3: a capped 100 ms step in the
 // 800 ms morph can advance eased progress by at most 3 * .1 / .8.
 assert(Math.abs(stall.after-stall.before)<=.3751,'A stalled frame must remain bounded to one 100 ms presentation step');
 const hiddenProgress=await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));return +document.querySelector('.folder-page-morph').dataset.progress;});
 await page.waitForTimeout(250); // Deliberate inactive-tab observation, not layout readiness.
 assert.equal(await page.locator('.folder-page-morph').getAttribute('data-progress'),String(hiddenProgress));
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
 await settled('PAGE_ACTIVE','year-2');assert.equal((await page.locator('nav[aria-label="Main navigation"]').boundingBox()).y,header.y);
 const phases=await page.evaluate(()=>probe.events.map(x=>x.state));
 for(const state of ['CRANE_TRAVEL','GRABBING','LIFTING','OPENING','ZOOMING_IN','MORPHING_TO_PAGE','PAGE_ACTIVE','MORPHING_TO_FOLDER','ZOOMING_OUT','CLOSING','RETURNING'])assert(phases.includes(state),`Missing ${state}`);
 const start=phases.indexOf('MORPHING_TO_FOLDER');assert(phases.indexOf('RETURNING',start)<phases.indexOf('CRANE_TRAVEL',start),'Return old folder before picking another');
 await page.getByRole('button',{name:'Zoom Out',exact:true}).filter({visible:true}).click();await settled('IDLE','home');assert.equal(await page.locator('.folder-hero').getAttribute('data-selected'),'');
 assert(await page.evaluate(()=>originalCanvas===document.querySelector('.archive-canvas')),'Archive must remain mounted');
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'3rd Year',exact:true}).click();await settled('PAGE_ACTIVE','year-3');
 await nav('year-4');await page.waitForTimeout(100);await nav('year-1');await page.waitForTimeout(100);await nav('about');await settled('PAGE_ACTIVE','about');assert.equal(await page.locator('.journey-page h1').textContent(),'A little about me.');
 await page.emulateMedia({reducedMotion:'reduce'});await nav('contact');await settled('PAGE_ACTIVE','contact');assert(await page.locator('.journey-page').getByText('Let’s stay in touch.',{exact:true}).isVisible());
 await nav('home');await settled('IDLE');
 await page.setViewportSize({width:390,height:844});await nav('ojt');await settled('PAGE_ACTIVE','ojt');await screenshot(page,{path:'artifacts/folder-navigation/mobile-ojt.png'});
 assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));
 await nav('year-4');await settled('PAGE_ACTIVE','year-4');assert(await page.locator('.journey-page').getByText('Baseline research project',{exact:true}).isVisible());
 await nav('home');await settled('IDLE');await screenshot(page,{path:'artifacts/folder-navigation/mobile-home.png'});
 await page.emulateMedia({reducedMotion:'no-preference'});await nav('year-2');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_PAGE');await nav('year-2');await settled('PAGE_ACTIVE','year-2');
 assert(await page.locator('.journey-page').evaluate(el=>!el.inert&&getComputedStyle(el).opacity==='1'),'Repeated destination during morph must reveal an interactive page');
 await nav('year-3');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_PAGE');await screenshot(page,{path:'artifacts/folder-navigation/mid-morph.png'},{paintFrames:false});await page.setViewportSize({width:768,height:1024});await settled('PAGE_ACTIVE','year-3');
 // Repeat both entry paths for every physical folder. No private user data is
 // modified: these pages use the published-content fixture above.
 for(const [index,id]of ['year-1','year-2','year-3','year-4','ojt','about','contact'].entries()){
  await nav('home');await settled('IDLE');
  await page.getByRole('navigation',{name:'Choose an archive folder'}).locator('button').nth(index).evaluate(button=>button.click());await settled('FOLDER_PREVIEW');
  await page.getByRole('button',{name:'View Folder',exact:true}).click();await settled('PAGE_ACTIVE',id);
  await nav('home');await settled('IDLE');await nav(id);await settled('PAGE_ACTIVE',id);
 }
 const samples=await page.evaluate(()=>continuity);
 assert(samples.some(s=>s.phase==='MORPHING_TO_FOLDER'&&s.progress>.05&&s.progress<.65&&s.preview),'Reverse must reveal printed preview before closing');
 assert(samples.filter(s=>s.morph).every(s=>s.sameTransform&&s.previewOpacity+s.pageOpacity>=.99),'Repeated transitions must never animate an empty paper surface');
 fs.writeFileSync('artifacts/folder-navigation/continuity.json',JSON.stringify(samples,null,2));
 await nav('year-1');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_FOLDER');await page.evaluate(()=>probe.unmount());await page.waitForTimeout(700);assert.equal(await page.locator('canvas').count(),0,'Unmount must release both renderer surfaces');
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(baseUrl+'/__folder-navigation-checks?deferred=1#/year-2');await page.locator('.archive-canvas').waitFor();await settled('IDLE','home');assert.equal(await page.locator('.folder-hero').getAttribute('data-selected'),'','Early Home must wait for the refreshed folder to be restored');
 await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};});
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(baseUrl+'/__folder-navigation-checks');await settled('IDLE');await nav('year-4');await settled('PAGE_ACTIVE','year-4');await nav('home');await settled('IDLE');
 await page.setViewportSize({width:1200,height:800});await page.goto(baseUrl+'/__folder-navigation-checks?gallery=1#/year-1');await page.locator('.editorial-project').first().waitFor();
 assert.equal(await page.locator('.editorial-project').count(),4);
 const cards=await page.locator('.editorial-project').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));assert(cards.every(card=>card.y===cards[0].y),'Desktop gallery needs four cards in one row');assert(cards[3].x>cards[2].x&&cards[2].x>cards[1].x&&cards[1].x>cards[0].x);
 const hash=await page.evaluate(()=>location.hash);await page.getByRole('link',{name:'Memories'}).click();assert.equal(await page.evaluate(()=>location.hash),hash,'Section anchors must preserve the chapter route');
 await page.setViewportSize({width:390,height:844});const mobileCards=await page.locator('.editorial-project').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));assert.equal(mobileCards[0].x,mobileCards[1].x);assert(mobileCards[1].y>mobileCards[0].y,'Mobile gallery needs one column');
 assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));
 assert.deepEqual(errors,[]);console.log('PASS: preview â†’ page, full reverse, tab pickup, year-to-year order, scroll/nav separation, latest request, all routes, mobile, reduced motion, persistent archive');
}catch(error){await failureScreenshot(page,'artifacts/folder-navigation/failure.png');console.log(await page.evaluate(()=>({state:document.querySelector('.folder-navigation')?.dataset,events:window.probe?.events.slice(-18)})));throw error;}finally{await browser.close();}

