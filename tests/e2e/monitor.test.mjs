import {useEmptyPublishedArchive} from '../helpers/content.mjs';
const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
﻿import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot,failureScreenshot,stableReader} from '../helpers/browser.mjs';
import {journeys} from '../../src/data/chapters.js';
assert.deepEqual(journeys.map(chapter=>chapter.id),['year-1','year-2','year-3','year-4','ojt','about']);
fs.mkdirSync('artifacts/live-monitor',{recursive:true});
const browser=await launchBrowser();
try{
 const page=await newPage(browser,{viewport:{width:1100,height:760},reducedMotion:'reduce'}),errors=[];
 await useEmptyPublishedArchive(page);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const settled=(state,id)=>page.waitForFunction(({state,id})=>{const el=document.querySelector('.folder-navigation');return el?.dataset.navigationState===state&&(!id||el.dataset.destination===id);},{state,id},{timeout:45000});
 const selected=()=>page.locator('nav[aria-label="Main navigation"] button.selected').textContent();
 await page.goto(baseUrl);
 await page.waitForFunction(()=>document.querySelector('.get-started')&&!document.querySelector('.get-started').disabled,undefined,{timeout:60000});
 await page.getByRole('button',{name:'Get Started'}).click();for(let i=0;i<9;i++)await page.getByRole('button',{name:'Please scroll',exact:true}).click();
 await page.locator('.room-landing').waitFor();await frame();
 const surface=page.locator('.monitor-surface'),surfaceBox=await surface.boundingBox();
 assert(surfaceBox?.width>100&&surfaceBox?.height>80,'The live screen should project into the room');
 await page.mouse.move(surfaceBox.x+surfaceBox.width/2,surfaceBox.y+surfaceBox.height/2);
 await page.waitForFunction(()=>document.querySelector('.monitor-surface')?.classList.contains('monitor-hover'));
 assert.equal(await surface.evaluate(el=>getComputedStyle(el).cursor),'pointer');
 await page.mouse.move(8,8);
 await page.waitForFunction(()=>!document.querySelector('.monitor-surface')?.classList.contains('monitor-hover'));
 await page.evaluate(()=>{window.originalBody=document.querySelector('.reader .article-body');window.originalArchive=document.querySelector('.archive-canvas');});
 assert.equal(await page.locator('.folder-hero').count(),1);
 // The Home archive stays on the physical monitor, with keyboard controls usable outside.
 await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('FOLDER_PREVIEW');
 await page.getByRole('button',{name:'View Folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('PAGE_ACTIVE','year-1');await frame();
 const hiddenFrames=await page.locator('.world > canvas,.archive-canvas').evaluateAll(nodes=>nodes.map(c=>+c.dataset.renderedFrames));
 assert.equal(await selected(),'1st Year');
 assert.match(await page.locator('.journey-progress-track').getAttribute('aria-valuetext'),/1st Year, 1 of 6/);
 assert.equal(await page.locator('.monitor-projection .journey-progress').count(),0);
 await page.waitForFunction(()=>{const paper=document.querySelector('.journey-page').getBoundingClientRect(),header=document.querySelector('.topbar').getBoundingClientRect();return paper.top>=header.bottom&&paper.top<=header.bottom+16;},undefined,{timeout:5000});
 const paper=page.locator('.journey-page'),bounds=await paper.boundingBox(),nav=await page.locator('.topbar').boundingBox();
 assert.equal(bounds.x,0);assert.equal(bounds.width,1100);assert(bounds.y>=nav.y+nav.height&&bounds.y<=nav.y+nav.height+16,JSON.stringify({bounds,nav}));
 assert(await page.locator('.reader').evaluate(el=>el.inert),'Background monitor controls must leave the keyboard order');
 await page.evaluate(()=>window.originalPage=document.querySelector('.journey-page'));
 const camera=await page.locator('.world > canvas').getAttribute('data-camera-position');
 await page.mouse.move(bounds.width*.7,bounds.y+100);await page.mouse.wheel(0,180);
 await page.waitForFunction(()=>document.querySelector('.journey-page').scrollTop>0);const scroll=await paper.evaluate(el=>el.scrollTop),color=await paper.evaluate(el=>getComputedStyle(el).backgroundColor);
 assert.equal(await page.locator('.world > canvas').getAttribute('data-camera-position'),camera,'Page scrolling must not move the camera');
 await page.getByRole('button',{name:'Switch to day mode',exact:true}).click();await frame();
 await page.waitForFunction(()=>document.querySelector('.world > canvas').dataset.daylight==='1.000');
 assert.equal(await paper.evaluate(el=>getComputedStyle(el).backgroundColor),color,'Editorial paper stays cream in both themes');
 assert.equal(await paper.evaluate(el=>el.scrollTop),scroll);assert(await page.evaluate(()=>originalPage===document.querySelector('.journey-page')));
 await page.getByRole('button',{name:'Switch to night mode',exact:true}).click();await frame();
 await screenshot(page,{path:'artifacts/live-monitor/chapter-page.png'});
 // The monitor remains an orange archive while a chapter is selected and
 // returning; its material must not depend on Home committing at the end.
 const toolbar=page.locator('.reader-toolbar');
 assert.equal(await toolbar.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(226, 118, 87)');
 assert.equal(await toolbar.locator('.reader-back').evaluate(el=>getComputedStyle(el).color),'rgb(37, 49, 75)');
 await paper.getByRole('button',{name:'Zoom Out',exact:true}).click();await settled('IDLE','home');await frame();
 assert.equal(await toolbar.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(226, 118, 87)');
 await screenshot(page,{path:'artifacts/live-monitor/zoom-out-toolbar.png'});
 await page.waitForFunction(previous=>{
  const world=document.querySelector('.world > canvas'),archive=document.querySelector('.archive-canvas');
  return world.dataset.renderState==='visible'&&+world.dataset.renderedFrames>previous[0]&&world.dataset.renderedDaylight==='0.000'&&+archive.dataset.renderedFrames>previous[1];
 },hiddenFrames);
 assert.equal(await selected(),'Home');assert(await page.evaluate(()=>originalBody===document.querySelector('.reader .article-body')&&originalArchive===document.querySelector('.archive-canvas')));
 await page.getByRole('button',{name:'Room',exact:true}).click();await page.locator('.room-landing').waitFor();await frame();
 const outside=await page.locator('.reader').boundingBox();await page.getByRole('button',{name:'Full view',exact:true}).click();await frame();
 // Validate the actual full-view endpoint, independent of the room's aspect ratio.
 await page.waitForFunction(width=>document.querySelector('.reader').getBoundingClientRect().width>Math.max(width+1,innerWidth*.9),outside.width);
 assert(await page.locator('.topbar').evaluate(el=>el.inert&&getComputedStyle(el).opacity==='0'));
 await page.keyboard.press('Escape');await stableReader(page);const normal=(await page.locator('.reader').boundingBox()).width;
 await page.emulateMedia({reducedMotion:'no-preference'});await frame();await page.getByRole('button',{name:'Full view',exact:true}).click();
 // Wait for React to commit the zoom intent before sending its interruption.
 await page.locator('.reader-expanded').waitFor();await frame();await page.keyboard.press('Escape');
 await page.waitForFunction(width=>!document.querySelector('.reader-expanded')&&Math.abs(document.querySelector('.reader').getBoundingClientRect().width-width)<3,normal,{timeout:30000});
 await page.emulateMedia({reducedMotion:'reduce'});await frame();
 // The existing compact navbar hides Reading mode below its desktop breakpoint.
 await page.setViewportSize({width:1440,height:900});await frame();
 await page.getByRole('button',{name:'Reading mode',exact:true}).click();await page.locator('.reading-mode .reader-full').waitFor();
 assert(await page.evaluate(()=>originalBody===document.querySelector('.reader .article-body')));
 await page.getByRole('button',{name:'3D view',exact:true}).click();await frame();assert.equal(await page.locator('.monitor-projection .reader').count(),1);
 await page.getByRole('button',{name:'Reading mode',exact:true}).click();await page.setViewportSize({width:390,height:844});await frame();
 await page.getByRole('button',{name:'Open ABOUT ME folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('FOLDER_PREVIEW');
 await page.getByRole('button',{name:'View Folder',exact:true}).focus();await page.keyboard.press('Enter');await settled('PAGE_ACTIVE','about');await frame();
 const mobile=await paper.boundingBox();assert.equal(mobile.x,0);assert.equal(mobile.width,390);assert(await paper.evaluate(el=>el.scrollWidth<=el.clientWidth));
 await screenshot(page,{path:'artifacts/live-monitor/mobile-page.png'});
 await page.goBack();await settled('IDLE','home');assert.equal(await selected(),'Home');
 await page.goForward();await settled('PAGE_ACTIVE','about');await page.reload();await settled('PAGE_ACTIVE','about');
 assert.equal(await selected(),'About');assert.equal(await page.locator('.journey-page h1').textContent(),'A little about me.');
 assert.deepEqual(errors,[]);console.log('PASS: outside Home keyboard controls, persistent monitor DOM, full-page bounds/scroll/themes, Full view/Escape interruption, Reading mode, mobile, history and reload');
}catch(error){const page=browser.contexts()[0]?.pages()[0];if(page){console.error('MONITOR DEBUG',await page.evaluate(()=>({app:document.querySelector('.app')?.className,reader:document.querySelector('.reader')?.className,width:document.querySelector('.reader')?.getBoundingClientRect().width,focus:document.activeElement?.outerHTML,scene:document.querySelector('.world > canvas')?.dataset})));await failureScreenshot(page,'artifacts/live-monitor/failure.png');}throw error;}finally{await browser.close();}
