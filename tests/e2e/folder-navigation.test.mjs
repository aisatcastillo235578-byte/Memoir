const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
fs.mkdirSync('artifacts/folder-navigation',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:.5,hasTouch:true});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});
const fixture=`<!doctype html><html><body style="margin:0;font-family:Manrope;background:#E27657;color:#25314B"><div id="root"></div><script type="module">
 import React from '/node_modules/.vite/deps/react.js';import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';import FolderNavigation from '/src/components/archive/FolderNavigation.jsx';import {chapters} from '/src/data/chapters.js';import ChapterPage from '/src/pages/ChapterPage.jsx';
 if(location.search.includes('gallery')){chapters.find(c=>c.id==='year-1').archive.projects=[1,2].map(i=>({id:'test-'+i,title:'Layout fixture '+i,description:'Test-only content for the responsive gallery.',technologies:['React','Three.js'],url:'https://example.com',images:[{src:'/favicon.svg',alt:'Gallery layout test'}]}));}
 const e=React.createElement,initialId=location.hash.replace(/^#\\/?/,'')||'home';window.probe={events:[],commits:[]};document.addEventListener('archive-navigation',event=>probe.events.push(event.detail));
 function App(){const [request,setRequest]=React.useState({id:initialId,serial:0}),[active,setActive]=React.useState(initialId);const go=id=>setRequest(old=>({id,serial:old.serial+1,mode:'push'}));window.probe.go=go;
 if(location.search.includes('gallery'))return e('div',{className:'journey-page'},e(ChapterPage,{chapter:chapters.find(c=>c.id==='year-1'),onNavigate:go}));
 return e('main',{'data-theme':'day'},e('nav',{'aria-label':'Main navigation',style:{height:60,display:'flex',gap:8,alignItems:'center'}},chapters.map(c=>e('button',{key:c.id,'aria-current':active===c.id?'page':undefined,onClick:()=>go(c.id)},c.label))),e('div',{className:'reader',style:{height:'calc(100dvh - 60px)',position:'relative'}},e('div',{className:'article-body navigation-body',style:{height:'100%'}},e(FolderNavigation,{initialId,request,onNavigate:go,onReading(){},onCommit:value=>{setActive(value.id);probe.commits.push(value);}}))));}
 const mount=document.getElementById('root'),reactRoot=ReactDOM.createRoot(mount);reactRoot.render(e(App));probe.unmount=()=>reactRoot.unmount();if(location.search.includes('deferred')){mount.style.display='none';setTimeout(()=>probe.go('home'),60);setTimeout(()=>mount.style.display='',180);}</script></body></html>`;
await page.route('**/__folder-navigation-checks*',route=>route.fulfill({contentType:'text/html',body:fixture}));
const settled=async(state,id)=>{await page.waitForFunction(({state,id})=>{const root=document.querySelector('.folder-navigation');return root?.dataset.navigationState===state&&(!id||root.dataset.destination===id);},{state,id},{timeout:45000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const nav=id=>page.evaluate(id=>probe.go(id),id);
try{
 await page.goto(baseUrl+'/__folder-navigation-checks');await settled('IDLE');await page.evaluate(()=>document.fonts.ready);
 await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('FOLDER_PREVIEW');
 const originalCanvas=await page.evaluate(()=>{window.originalCanvas=document.querySelector('.archive-canvas');return true;});assert(originalCanvas);
 await page.getByRole('button',{name:'View Folder',exact:true}).click();await settled('PAGE_ACTIVE','year-1');
 assert.equal(await page.locator('.journey-page h1').textContent(),'1st Year');assert(await page.locator('.journey-page').evaluate(el=>el.scrollHeight>el.clientHeight));
 const paper=await page.locator('.journey-page').boundingBox();assert.equal(paper.x,0);assert.equal(paper.width,1200);assert.equal(paper.y,72);
 assert.equal(await page.locator('.journey-page').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 237, 225)');
 await page.screenshot({path:'artifacts/folder-navigation/year-one.png'});
 await page.locator('.journey-page').evaluate(el=>el.scrollTop=el.scrollHeight);const header=await page.locator('nav[aria-label="Main navigation"]').boundingBox();
 await nav('year-2');await settled('PAGE_ACTIVE','year-2');assert.equal((await page.locator('nav[aria-label="Main navigation"]').boundingBox()).y,header.y);
 const phases=await page.evaluate(()=>probe.events.map(x=>x.state));
 for(const state of ['CRANE_TRAVEL','GRABBING','LIFTING','OPENING','ZOOMING_IN','MORPHING_TO_PAGE','PAGE_ACTIVE','MORPHING_TO_FOLDER','ZOOMING_OUT','CLOSING','RETURNING'])assert(phases.includes(state),`Missing ${state}`);
 const start=phases.indexOf('MORPHING_TO_FOLDER');assert(phases.indexOf('RETURNING',start)<phases.indexOf('CRANE_TRAVEL',start),'Return old folder before picking another');
 await page.getByRole('button',{name:'Zoom Out',exact:true}).filter({visible:true}).click();await settled('IDLE','home');assert.equal(await page.locator('.folder-hero').getAttribute('data-selected'),'');
 assert(await page.evaluate(()=>originalCanvas===document.querySelector('.archive-canvas')),'Archive must remain mounted');
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'3rd Year',exact:true}).click();await settled('PAGE_ACTIVE','year-3');
 await nav('year-4');await page.waitForTimeout(100);await nav('year-1');await page.waitForTimeout(100);await nav('about');await settled('PAGE_ACTIVE','about');assert.equal(await page.locator('.journey-page h1').textContent(),'About');
 await page.emulateMedia({reducedMotion:'reduce'});await nav('contact');await settled('PAGE_ACTIVE','contact');assert(await page.locator('.journey-page').getByText('Contact information',{exact:true}).isVisible());
 await nav('home');await settled('IDLE');
 await page.setViewportSize({width:390,height:844});await nav('ojt');await settled('PAGE_ACTIVE','ojt');await page.screenshot({path:'artifacts/folder-navigation/mobile-ojt.png'});
 assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));
 await nav('year-4');await settled('PAGE_ACTIVE','year-4');assert(await page.locator('.journey-page').getByText('Baseline research project',{exact:true}).isVisible());
 await nav('home');await settled('IDLE');await page.screenshot({path:'artifacts/folder-navigation/mobile-home.png'});
 await page.emulateMedia({reducedMotion:'no-preference'});await nav('year-2');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_PAGE');await nav('year-2');await settled('PAGE_ACTIVE','year-2');
 assert(await page.locator('.journey-page').evaluate(el=>!el.inert&&getComputedStyle(el).opacity==='1'),'Repeated destination during morph must reveal an interactive page');
 await nav('year-3');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_PAGE');await page.screenshot({path:'artifacts/folder-navigation/mid-morph.png'});await page.setViewportSize({width:768,height:1024});await settled('PAGE_ACTIVE','year-3');
 await nav('year-1');await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='MORPHING_TO_FOLDER');await page.evaluate(()=>probe.unmount());await page.waitForTimeout(700);assert.equal(await page.locator('canvas').count(),0,'Unmount must release both renderer surfaces');
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(baseUrl+'/__folder-navigation-checks?deferred=1#/year-2');await page.locator('.archive-canvas').waitFor();await settled('IDLE','home');assert.equal(await page.locator('.folder-hero').getAttribute('data-selected'),'','Early Home must wait for the refreshed folder to be restored');
 await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};});
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(baseUrl+'/__folder-navigation-checks');await settled('IDLE');await nav('year-4');await settled('PAGE_ACTIVE','year-4');await nav('home');await settled('IDLE');
 await page.setViewportSize({width:1200,height:800});await page.goto(baseUrl+'/__folder-navigation-checks?gallery=1#/year-1');await page.locator('.editorial-project').first().waitFor();
 assert.equal(await page.locator('.editorial-project').count(),2);
 const cards=await page.locator('.editorial-project').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));assert.equal(cards[0].y,cards[1].y);assert(cards[1].x>cards[0].x,'Desktop gallery needs two columns');
 const hash=await page.evaluate(()=>location.hash);await page.getByRole('link',{name:'Reflection'}).click();assert.equal(await page.evaluate(()=>location.hash),hash,'Section anchors must preserve the chapter route');
 await page.setViewportSize({width:390,height:844});const mobileCards=await page.locator('.editorial-project').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));assert.equal(mobileCards[0].x,mobileCards[1].x);assert(mobileCards[1].y>mobileCards[0].y,'Mobile gallery needs one column');
 assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));
 assert.deepEqual(errors,[]);console.log('PASS: preview â†’ page, full reverse, tab pickup, year-to-year order, scroll/nav separation, latest request, all routes, mobile, reduced motion, persistent archive');
}catch(error){await page.screenshot({path:'artifacts/folder-navigation/failure.png'});console.log(await page.evaluate(()=>({state:document.querySelector('.folder-navigation')?.dataset,events:window.probe?.events.slice(-18)})));throw error;}finally{await browser.close();}

