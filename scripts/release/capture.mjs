import fs from 'node:fs';
import {launchBrowser,newPage,screenshot} from '../../tests/helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../../tests/helpers/content.mjs';
const label=process.argv[2]||'before',base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173',output=`artifacts/release/${label}`;
if(!/^(before|after)$/.test(label))throw Error('Use before or after');
fs.mkdirSync(output,{recursive:true});const browser=await launchBrowser(),measurements=[];
try{
 for(const width of [1440,390]){
  const page=await newPage(browser,{viewport:{width,height:900},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);
  await page.goto(base);await page.getByRole('button',{name:'Get Started',exact:true}).waitFor({timeout:120000});
  await page.waitForFunction(()=>!document.querySelector('.figma-welcome-start')?.disabled&&document.querySelector('.world>canvas')?.dataset.ready==='true',undefined,{timeout:120000});
  measurements.push(await page.evaluate(width=>({width,engine:navigator.userAgent,emulated:true,navigation:performance.getEntriesByType('navigation').map(n=>({domContentLoaded:n.domContentLoadedEventEnd,load:n.loadEventEnd})),sceneReadyMs:Number(document.querySelector('.world>canvas').dataset.readyAt),shaderWarmupMs:Number(document.querySelector('.world>canvas').dataset.warmupMs),resources:performance.getEntriesByType('resource').map(r=>({name:new URL(r.name).pathname,transferSize:r.transferSize,encodedBodySize:r.encodedBodySize,duration:r.duration}))}),width));
  await screenshot(page,{path:`${output}/welcome-${width}.png`});
  await page.getByRole('button',{name:'Get Started',exact:true}).click();for(let i=0;i<9;i++)await page.getByRole('button',{name:'Please scroll',exact:true}).click();await page.locator('.room-landing').waitFor();
  await screenshot(page,{path:`${output}/room-${width}.png`});await page.getByRole('button',{name:'Open monitor',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.monitor-surface').getAttribute('aria-busy')==='false');
  await screenshot(page,{path:`${output}/home-${width}.png`});await page.getByRole('button',{name:'Open 2ND YEAR folder',exact:true}).evaluate(el=>el.click());await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='FOLDER_PREVIEW');
  await screenshot(page,{path:`${output}/preview-${width}.png`});await page.getByRole('button',{name:'View Folder',exact:true}).filter({visible:true}).click();await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='PAGE_ACTIVE');
  await screenshot(page,{path:`${output}/chapter-${width}.png`});await page.close();
 }
 fs.writeFileSync(`${output}/performance.json`,JSON.stringify({label,environment:'Windows headless Chromium; software WebGL; reduced-motion capture; test DPR; local development server',realDevice:false,hardwareFPSMeasured:false,measurements},null,2));
}finally{await browser.close();}
