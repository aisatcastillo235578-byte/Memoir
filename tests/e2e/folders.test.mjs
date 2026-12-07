const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot,paint} from '../helpers/browser.mjs';
import {chapterDesigns,chapterSubtitle} from '../../src/data/figma-design.js';
import {folders} from '../../src/data/folders.js';
fs.mkdirSync('artifacts/folders',{recursive:true});
const browser=await launchBrowser();
const page=await newPage(browser,{viewport:{width:1440,height:900}});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message);});
await page.route('**/__folder-checks',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"><div id="root" style="height:100dvh"></div><script type="module">import React from "/node_modules/.vite/deps/react.js";import ReactDOM from "/node_modules/.vite/deps/react-dom_client.js";import FolderHero from "/src/pages/HomePage.jsx";ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(FolderHero));</script></body></html>'}));
const settle=async()=>{await page.waitForFunction(()=>document.querySelector('.folder-hero')?.dataset.phase==='open'&&(document.querySelector('.folder-hero').dataset.fallback==='true'||document.querySelector('.archive-stage').dataset.animating==='false'),undefined,{timeout:30000});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
async function select(index){await page.getByRole('button',{name:`Open ${folders[index].label} folder`,exact:true}).focus();await page.keyboard.press('Enter');await settle();}
try{
 await page.goto(baseUrl+'/__folder-checks');await page.locator('.archive-canvas').waitFor();await page.evaluate(()=>document.fonts.ready);await screenshot(page,{path:'artifacts/folders/desktop-pile.png'});
 await page.mouse.click(406,480);await settle();assert.equal(await page.locator('.folder-hero').getAttribute('data-selected'),'year1');await page.getByRole('heading',{name:'1st Year',exact:true}).waitFor();assert.equal(await page.locator('.folder-buttons button').count(),2);await screenshot(page,{path:'artifacts/folders/desktop-open.png'});
 const original=await page.locator('.folder-paper').boundingBox();await page.getByRole('button',{name:'View Folder',exact:true}).click();await settle();const enlarged=await page.locator('.folder-paper').boundingBox();assert(enlarged.width>original.width*1.5);
 await screenshot(page,{path:'artifacts/folders/desktop-zoom.png'});await page.getByRole('button',{name:'Zoom Out',exact:true}).click();await settle();const restored=await page.locator('.folder-paper').boundingBox();assert(Math.abs(restored.width-original.width)<1,JSON.stringify({original,restored}));assert.equal(await page.locator('.folder-hero').getAttribute('data-phase'),'open');
 // Last selection wins, but each attached folder is safely put back first.
 await page.getByRole('button',{name:'Open 2ND YEAR folder'}).focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Open OJT folder'}).focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.selected==='ojt'&&document.querySelector('.folder-hero').dataset.phase==='open',undefined,{timeout:30000});
 await page.getByRole('button',{name:'View Folder',exact:true}).click();await page.waitForTimeout(120);await page.getByRole('button',{name:'Zoom Out',exact:true}).click();await settle();assert.equal(await page.locator('.folder-hero').getAttribute('data-zoomed'),'false');
 await page.setViewportSize({width:390,height:844});await paint(page);await screenshot(page,{path:'artifacts/folders/mobile-open.png'});await page.getByRole('button',{name:'View Folder',exact:true}).click();await settle();
 const mobile=await page.locator('.folder-paper').boundingBox();assert(mobile.x>=-2&&mobile.x+mobile.width<=392,JSON.stringify(mobile));assert(mobile.width>340&&mobile.width<380,JSON.stringify(mobile));
 for(const name of ['View Folder','Zoom Out'])assert(await page.getByRole('button',{name,exact:true}).isVisible());await screenshot(page,{path:'artifacts/folders/mobile-zoom.png'});
 await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Return folder to pile'}).click();await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='idle');await select(5);await page.getByRole('heading',{name:'A little about me.'}).waitFor();
 await page.getByRole('button',{name:'Zoom Out',exact:true}).focus();await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='idle');
 await page.setViewportSize({width:768,height:1024});await select(2);await screenshot(page,{path:'artifacts/folders/tablet-open.png'});
 for(let i=0;i<folders.length;i++){await select(i);const copy=page.locator('.folder-copy'),design=chapterDesigns[folders[i].route];if(design){assert.equal(await copy.locator('h2').textContent(),design.title);assert.equal(await copy.locator('.folder-subtitle').textContent(),chapterSubtitle);assert.equal(await copy.locator('p').textContent(),design.intro);}const size=await copy.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,paragraph:getComputedStyle(el.querySelector('p')).fontSize}));assert(size.scroll<=size.height,folders[i].id+' '+JSON.stringify(size));}
 for(const [width,height] of [[1024,768],[820,1180],[320,640]]){await page.setViewportSize({width,height});await settle();await page.getByRole('button',{name:'View Folder',exact:true}).click();await settle();const box=await page.locator('.folder-paper').boundingBox();assert(box.x>=-2&&box.x+box.width<=width+2,JSON.stringify({width,box}));await screenshot(page,{path:`artifacts/folders/responsive-${width}.png`});}
 await page.addInitScript(()=>{const getContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:getContext.call(this,type,...args);};});
 await page.reload();await page.waitForFunction(()=>document.querySelector('.folder-hero')?.dataset.fallback==='true');await select(0);await page.getByRole('button',{name:'View Folder',exact:true}).click();assert(await page.getByRole('button',{name:'Zoom Out',exact:true}).isVisible());await screenshot(page,{path:'artifacts/folders/canvas-fallback.png'});
 assert.deepEqual(errors,[]);console.log(`Folder checks passed: real mesh click, all ${folders.length} folders, pickup/open, exact zoom restoration, queued selection, quick zoom reversal, 1440/1024/820/768/390/320 layouts, reduced motion, keyboard, Canvas fallback.`);
}finally{await browser.close();}
