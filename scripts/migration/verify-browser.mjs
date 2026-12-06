// Opt-in live browser check. No traces, videos, screenshots, or credential logs.
import {launchBrowser,newPage} from '../../tests/helpers/browser.mjs';
import fs from 'node:fs';
let browser,stage='configuration',passed=[],errors=0,loggedIn=false,page;
const ensure=(value,label)=>{if(!value)throw Error(label);};
const base='http://127.0.0.1:5173';
try{
 ensure(process.env.SUPABASE_TEST_EMAIL&&process.env.SUPABASE_TEST_PASSWORD,'Private inputs required');
 const verified=JSON.parse(fs.readFileSync('artifacts/hosted-verification.json','utf8'));
 ensure(verified.complete&&verified.import?.verified,'Verified import required');
 browser=await launchBrowser();page=await newPage(browser,{viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 page.on('pageerror',()=>errors++);
 stage='real login';await page.goto(base+'/admin/login',{waitUntil:'domcontentloaded'});
 await page.getByLabel('Email address',{exact:true}).fill(process.env.SUPABASE_TEST_EMAIL);
 await page.getByLabel('Password',{exact:true}).fill(process.env.SUPABASE_TEST_PASSWORD);
 const loginResponse=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/login'&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 const login=await loginResponse;ensure(login.status()===200&&(await login.json()).backend==='supabase','Actual app must use Supabase');loggedIn=true;
 await page.getByRole('heading',{name:'1st Year',exact:true}).waitFor();passed.push('Actual website administrator login uses Supabase');
 stage='imported image library';await page.getByText('Choose existing uploads / manage storage',{exact:true}).first().click();
 await page.waitForFunction(expected=>{const images=[...document.querySelectorAll('.admin-media-library img')];return images.length===expected&&images.every(img=>img.complete&&img.naturalWidth>0);},verified.integrity.files,{timeout:30000});
 passed.push('All '+verified.integrity.files+' imported private images display in the real administrator library');
 stage='mobile administrator layout';await page.setViewportSize({width:390,height:844});
 ensure(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth),'Responsive admin must not overflow');passed.push('Mobile administrator layout fits viewport');
 stage='real logout';await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Your private archive.'}).waitFor();loggedIn=false;
 const session=await page.request.get(base+'/api/admin/session');ensure(session.status()===401,'Signed-out browser session denied');passed.push('Actual browser logout and signed-out rejection');
 stage='public hosted pages';
 for(const [width,height]of [[1440,1000],[390,844]]){
  await page.setViewportSize({width,height});
  for(const id of ['year-1','year-2','year-3','year-4','ojt','about','contact']){
   const content=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/content'&&r.status()===200);
   await page.goto(base+'/#/'+id,{waitUntil:'domcontentloaded'});await content;
   await page.waitForFunction(id=>{const root=document.querySelector('.folder-navigation');return root?.dataset.navigationState==='PAGE_ACTIVE'&&root.dataset.destination===id;},id,{timeout:60000});
   await page.waitForFunction(()=>!document.querySelector('.archive-connection-status'));
   ensure(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth),'Chapter must not overflow');
  }
 }
 passed.push('Seven public chapter/About/Contact destinations render with real hosted data at desktop and mobile sizes');
 ensure(errors===0,'No browser runtime errors');passed.push('Zero browser runtime errors');
 fs.writeFileSync('artifacts/hosted-browser-verification.json',JSON.stringify({passed,checkedAt:new Date().toISOString(),credentialCapture:false},null,2));
 console.log(JSON.stringify({passed},null,2));
}catch{console.error('Hosted browser verification stopped at '+stage+'. Sensitive details withheld.');process.exitCode=1;}
finally{
 if(loggedIn&&page)try{await page.getByRole('button',{name:'Sign out',exact:true}).click();}catch{}
 await browser?.close();
}
