import {useEmptyPublishedArchive} from '../helpers/content.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot} from '../helpers/browser.mjs';
import {chapterDesigns} from '../../src/data/figma-design.js';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
const browser=await launchBrowser(),errors=[];
fs.mkdirSync('artifacts/figma-design',{recursive:true});
async function settled(page,id){await page.waitForFunction(id=>{const el=document.querySelector('.folder-navigation');return el?.dataset.navigationState===(id==='home'?'IDLE':'PAGE_ACTIVE')&&el.dataset.destination===id;},id,{timeout:60000});}
async function navigate(page,label,id){
 const navigation=page.getByRole('navigation',{name:'Main navigation'});
 if(!await navigation.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();
 await navigation.getByRole('button',{name:label,exact:true}).click();await settled(page,id);
}
try{
 for(const [width,height]of [[1440,1000],[1024,900],[768,1024],[390,844]]){
  const page=await newPage(browser,{viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});await useEmptyPublishedArchive(page);await page.route('**/api/contact/challenge',route=>route.fulfill({status:503,json:{error:'Message service unavailable'}}));page.on('pageerror',error=>errors.push(error.message));
  for(const id of ['year-1','year-2','year-3','year-4','ojt','about','contact']){
   await page.goto(`${base}/?design-check=${id}#/${id}`);await settled(page,id);
   await page.evaluate(()=>document.fonts.ready);
   assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth),`${id} overflows at ${width}`);
   assert.equal(await page.locator('.topbar').evaluate(el=>getComputedStyle(el).top),'0px','Paper navigation must stay at the top');
   if(chapterDesigns[id])assert.equal(await page.locator('.editorial-intro').textContent(),chapterDesigns[id].intro);
   for(const image of await page.locator('.memoir-design-page img').all())assert(await image.evaluate(el=>el.complete&&el.naturalWidth>0),`Broken image on ${id}`);
   await screenshot(page,{path:`artifacts/figma-design/${width}-${id}.png`});
   if(id==='about'||id==='year-4'){
    await page.locator('.journey-page').evaluate(el=>el.scrollTop=el.scrollHeight);await screenshot(page,{path:`artifacts/figma-design/${width}-${id}-bottom.png`});
   }
   if(id==='contact'){
    assert.equal(await page.locator('.contact-links a').count(),3);
    assert.equal(await page.locator('.contact-links a').first().getAttribute('href'),'mailto:aisat.castillo235578%40gmail.com');
    assert(await page.getByRole('button',{name:'Send message',exact:true}).isDisabled());
    assert((await page.locator('#message-delivery-status').textContent()).includes('temporarily unavailable'));
    await page.locator('.journey-page').evaluate(el=>el.scrollTop=el.scrollHeight);await screenshot(page,{path:`artifacts/figma-design/${width}-contact-bottom.png`});
   }
  }
  await navigate(page,'About','about');
  await page.waitForFunction(()=>document.querySelector('.journey-page h1')===document.activeElement,undefined,{timeout:5000});
  await page.close();console.log(`PASS exact chapter copy, responsive pages, assets, contacts and delivery disclosure at ${width}`);
 }
 // Synthetic records exist only in the intercepted browser response, never in site data.
 const page=await newPage(browser,{viewport:{width:1200,height:850},reducedMotion:'reduce'});await useEmptyPublishedArchive(page);page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/content',async route=>{
  const projects=Array.from({length:6},(_,i)=>({id:'fixture-'+i,title:'Test project '+i,description:'Fixture details '+i,reflection:'Fixture reflection '+i,images:[{src:'/favicon.svg',alt:'First fixture image'},{src:'/favicon.svg',alt:'Second fixture image'}],technologies:['React'],url:'https://example.com'}));
  await route.fulfill({json:{chapters:{'year-2':{projects,memories:[],reflections:[],about:null},'year-3':{projects:[],memories:[],reflections:[],about:null}}}});
 });
 await page.goto(`${base}/#/year-2`);await settled(page,'year-2');
 const opener=page.getByRole('button',{name:'View Test project 4',exact:true});await opener.scrollIntoViewIfNeeded();
 const top=await page.locator('.journey-page').evaluate(el=>el.scrollTop);
 await opener.click();assert(await page.getByRole('dialog').isVisible());
 await page.getByRole('button',{name:'Next picture →',exact:true}).click();assert(await page.getByRole('dialog').getByRole('img',{name:'Second fixture image',exact:true}).isVisible());
 await page.getByRole('button',{name:'Details',exact:true}).click();assert((await page.getByRole('region',{name:'details',exact:true}).textContent()).includes('Fixture details 4'));
 await page.getByRole('button',{name:'Reflection',exact:true}).click();assert((await page.getByRole('region',{name:'reflection',exact:true}).textContent()).includes('Fixture reflection 4'));
 await page.getByRole('button',{name:'Close and return',exact:true}).click();assert(!await page.getByRole('dialog').isVisible());
 assert.equal(await page.locator('.journey-page').evaluate(el=>el.scrollTop),top);assert(await opener.evaluate(el=>el===document.activeElement));
 await opener.click();await page.keyboard.press('Escape');assert(!await page.getByRole('dialog').isVisible());assert.equal(new URL(page.url()).hash,'#/year-2');
 await page.getByRole('link',{name:'Memories',exact:true}).click();assert.equal(new URL(page.url()).hash,'#/year-2');
 await navigate(page,'3rd Year','year-3');assert.equal(await page.locator('.editorial-gallery article').count(),0);
 assert.equal(await page.locator('.year-memories img').count(),0);assert.equal(await page.locator('.year-reflections').count(),0);
 await page.getByRole('button',{name:'Switch to day mode'}).click();assert.equal(await page.locator('.app').getAttribute('data-theme'),'day');
 await navigate(page,'Home','home');assert(await page.locator('.archive-canvas').count());
 assert.equal(await page.locator('.archive-keyboard button').count(),7);
 await screenshot(page,{path:'artifacts/figma-design/home-seven-folders.png'});
 await page.getByRole('button',{name:'Open CONTACT ME folder',exact:true}).focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.folder-navigation').dataset.navigationState==='FOLDER_PREVIEW');
 await page.getByRole('button',{name:'View Folder',exact:true}).click();await settled(page,'contact');
 assert.equal(await page.locator('.journey-page h1').textContent(),'Contact');
 await page.close();assert.deepEqual(errors,[]);console.log('PASS project pictures/details/reflection, close/Escape, gallery scroll/focus restoration, placeholder state, theme and Home archive');
}finally{await browser.close();}
