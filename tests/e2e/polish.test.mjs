import {useEmptyPublishedArchive} from '../helpers/content.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot} from '../helpers/browser.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
fs.mkdirSync('artifacts/polish/after',{recursive:true});
const browser=await launchBrowser(),errors=[];
async function settled(page,id){await page.waitForFunction(id=>{const n=document.querySelector('.folder-navigation');return n?.dataset.navigationState===(id==='home'?'IDLE':'PAGE_ACTIVE')&&n.dataset.destination===id;},id,{timeout:60000});}
async function nav(page,label,id){if(await page.getByRole('button',{name:'Menu',exact:true}).isVisible()&&!await page.getByRole('navigation',{name:'Main navigation'}).isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();await settled(page,id);}
try{
 for(const [name,width,height] of [['mobile',390,844],['tablet',768,1024],['laptop',1366,768],['desktop',1920,1080]]){
  const page=await newPage(browser,{viewport:{width,height},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/#/year-1`);await settled(page,'year-1');await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('.year-board-heading .archive-draft').count(),0,'Private draft markers must not appear publicly');
  assert.equal(await page.locator('.year-reflections .editorial-note').count(),0,'Unpublished reflection prompts must stay empty');
  assert((await page.locator('.editorial-intro').innerText()).includes('Computer Science'),'Use the latest approved Figma introduction');
  assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth),'Paper must not overflow');
  await screenshot(page,{path:`artifacts/polish/after/${name}-year.png`});
  await page.getByRole('button',{name:'Switch to day mode'}).click();assert.equal(await page.locator('.app').getAttribute('data-theme'),'day');
  await page.getByRole('button',{name:'Switch to night mode'}).click();assert.equal(await page.locator('.app').getAttribute('data-theme'),'night');
  if(width<=760){await page.getByRole('button',{name:'Menu',exact:true}).click();await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Menu',exact:true}).getAttribute('aria-expanded'),'false');assert(await page.getByRole('button',{name:'Menu',exact:true}).evaluate(el=>el===document.activeElement));}
  await nav(page,'About','about');assert.equal(await page.locator('#archive-projects').count(),0);assert((await page.locator('#archive-profile').innerText()).includes('AISAT College'));
  await nav(page,'Contact','contact');assert.equal(await page.locator('#archive-reflection').count(),0);
  assert.equal(await page.locator('.contact-links a').count(),3);assert.equal(await page.locator('.contact-links a').first().getAttribute('href'),'mailto:aisat.castillo235578%40gmail.com');
  assert.equal(await page.locator('.contact-links a').nth(1).getAttribute('href'),'https://github.com/aisatcastillo235578-byte');
  await screenshot(page,{path:`artifacts/polish/after/${name}-contact.png`});
  await nav(page,'Home','home');await screenshot(page,{path:`artifacts/polish/after/${name}-archive.png`});
  await page.getByRole('button',{name:'Open 1ST YEAR folder',exact:true}).focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.folder-hero').dataset.phase==='open');
  await page.getByRole('button',{name:'View Folder',exact:true}).click();await settled(page,'year-1');
  assert(await page.locator('.journey-page h1').evaluate(el=>el===document.activeElement),'Chapter title must receive focus');
  await page.close();console.log(`PASS polish ${name}: draft, profile, approved contacts, archive selection, chapter focus and fit`);
 }
 const page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/#/year-1`);await settled(page,'year-1');
 await page.waitForFunction(()=>document.querySelector('.world > canvas')?.dataset.sceneTheme&&document.querySelector('.world > canvas')?.dataset.cameraPosition,undefined,{timeout:120000});
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'3D view',exact:true}).click();
 await nav(page,'Home','home');await page.locator('.monitor-overlay').waitFor();
 const archive=await page.locator('.folder-hero').boundingBox();assert(archive.width>=360&&archive.height>650,JSON.stringify(archive));
 await screenshot(page,{path:'artifacts/polish/after/mobile-expanded-archive.png'});
 await page.getByRole('button',{name:'Back to monitor',exact:true}).click();await page.locator('.monitor-overlay').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Full view',exact:true}).click();await page.locator('.monitor-overlay').waitFor();
 await page.keyboard.press('Escape');await page.locator('.monitor-overlay').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Reading mode',exact:true}).click();assert(await page.locator('.app.reading-mode').count());
 // Real WEBGL_lose_context event: reading and navigation must survive; retry replaces the renderer.
 const old=await page.locator('.world > canvas').elementHandle();
 await old.evaluate(canvas=>{const gl=canvas.getContext('webgl2');const extension=gl?.getExtension('WEBGL_lose_context');if(!extension)throw Error('WEBGL_lose_context unavailable');extension.loseContext();});
 await page.getByRole('button',{name:'Retry 3D',exact:true}).waitFor();await nav(page,'Contact','contact');
 assert(await page.locator('.contact-links a').first().isVisible());
 await page.getByRole('button',{name:'Retry 3D',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('.recovery-note')&&document.querySelector('.world > canvas')?.dataset.cameraPosition,undefined,{timeout:120000});
 assert.equal(await old.evaluate(canvas=>canvas.isConnected),false,'Retry must dispose the failed renderer');assert.equal(new URL(page.url()).hash,'#/contact');
 await page.close();assert.deepEqual(errors,[]);console.log('PASS polish: direct chapter route, mobile reading/full view/Escape, real context loss, retained Contact route, successful renderer retry');
}finally{await browser.close();}
