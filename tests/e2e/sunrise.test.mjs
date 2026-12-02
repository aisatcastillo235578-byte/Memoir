const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('artifacts/sunrise',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:650},deviceScaleFactor:.65});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(baseUrl);
 await page.waitForFunction(()=>document.querySelector('.get-started')&&!document.querySelector('.get-started').disabled,undefined,{timeout:60000});
 const value=()=>page.locator('.world > canvas').getAttribute('data-daylight');
 const endpoint=day=>page.waitForFunction(day=>document.querySelector('canvas').dataset.daylight===day,day,{timeout:45000});
 await page.screenshot({path:'artifacts/sunrise/night.png'});
 const camera=await page.locator('.world > canvas').getAttribute('data-camera-position');
 await page.getByRole('button',{name:'Switch to day mode',exact:true}).click();
 const intermediate=await page.waitForFunction(()=>{const d=+document.querySelector('canvas').dataset.daylight;return d>.1&&d<.85?d:false},undefined,{timeout:30000});
 console.log('Sunrise intermediate:',await intermediate.jsonValue());
 await page.screenshot({path:'artifacts/sunrise/rising.png'});
 await endpoint('1.000');await page.screenshot({path:'artifacts/sunrise/day.png'});
 assert.equal(await page.locator('.world > canvas').getAttribute('data-camera-position'),camera,'Theme must not move the camera');
 await page.getByRole('button',{name:'Switch to night mode',exact:true}).click();await endpoint('0.000');
 // Interrupt Day before it settles, then return to Night with no stale completion.
 const reversedAt=await page.evaluate(()=>new Promise(resolve=>{
   document.querySelector('[aria-label="Switch to day mode"]').click();
   const reverse=()=>{const progress=+document.querySelector('canvas').dataset.daylight;
     if(progress>.05){document.querySelector('[aria-label="Switch to night mode"]').click();resolve(progress);}
     else requestAnimationFrame(reverse);
   };requestAnimationFrame(reverse);
 }));
 assert.ok(reversedAt>0&&reversedAt<1,'Quick toggle must interrupt an unfinished sunrise');
 await endpoint('0.000');
 await page.waitForTimeout(4500);assert.equal(await value(),'0.000');
 await page.reload();await endpoint('0.000');
 assert.equal(await page.locator('.app').getAttribute('data-theme'),'night');
 assert.deepEqual(errors,[]);
 console.log('PASS: preview Day to Night, intermediate sunrise, rapid reversal, stable camera, saved Night after reload, no rendering errors');
}finally{await browser.close()}
