import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launchBrowser,newPage,screenshot} from '../helpers/browser.mjs';
import {useEmptyPublishedArchive} from '../helpers/content.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173',browser=await launchBrowser(),errors=[];
fs.mkdirSync('artifacts/contact',{recursive:true});
try{
 for(const width of [1440,390]){
  const page=await newPage(browser,{viewport:{width,height:900},reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));await useEmptyPublishedArchive(page);
  let submissions=0,fail=true;
  await page.route('**/api/contact/challenge',route=>route.fulfill({json:{challenge:'browser-only-fixture'}}));
  await page.route('**/api/contact',async route=>{submissions++;const value=route.request().postDataJSON();assert.equal(value.name,'Browser visitor');assert(value.submissionId);await route.fulfill({status:fail?503:200,json:fail?{error:'Connection unavailable; please retry.'}:{ok:true,message:'Your message has been saved. Thank you for getting in touch.'}});});
  await page.goto(base+'/#/contact');await page.waitForFunction(()=>document.querySelector('.folder-navigation')?.dataset.navigationState==='PAGE_ACTIVE',undefined,{timeout:60000});
  const cards=page.locator('.contact-links a');assert.equal(await cards.count(),3);assert.equal(await cards.nth(2).getAttribute('href'),'https://www.linkedin.com/in/melven-castillo-4822b6424/');assert((await cards.nth(2).textContent()).includes('Melven Castillo'));assert.equal(await cards.nth(1).getAttribute('target'),'_blank');assert.equal(await cards.nth(1).getAttribute('rel'),'noopener noreferrer');
  const form=page.locator('.contact-message form'),send=form.getByRole('button',{name:'Send message',exact:true});await send.waitFor();await form.locator('[name=name]').fill('Browser visitor');await form.locator('[name=email]').fill('visitor@example.com');await form.locator('[name=message]').fill('A private browser fixture.');
  await send.click();await form.getByRole('alert').waitFor();assert.equal(await form.locator('[name=message]').inputValue(),'A private browser fixture.','Failed requests keep the message');
  fail=false;await send.click();await form.getByRole('status').filter({hasText:'has been saved'}).waitFor();assert.equal(await form.locator('[name=message]').inputValue(),'');assert.equal(submissions,2);
  assert(await page.locator('.journey-page').evaluate(el=>el.scrollWidth<=el.clientWidth));await screenshot(page,{path:`artifacts/contact/public-${width}.png`});await page.close();
 }
 const page=await newPage(browser,{viewport:{width:1280,height:900}});page.on('pageerror',e=>errors.push(e.message));
 const messages=[{id:'11111111-1111-4111-8111-111111111111',sender_name:'Browser visitor',email:'visitor@example.com',message:'A private message\n<script>plain text only</script>',created_at:'2026-12-06T00:00:00Z',is_read:false,notification_status:'failed'}];let deletes=0,searches=0;
 await page.route('**/api/admin/**',async route=>{const req=route.request(),url=new URL(req.url()),name=url.pathname.slice(11);let value={ok:true};
  if(name==='session')value={email:'admin@example.test',csrf:'fixture',backend:'supabase'};
  else if(name==='content')value={entries:[],media:[]};
  else if(name==='messages'){searches++;const q=url.searchParams.get('q')||'',status=url.searchParams.get('status')||'all';const selected=messages.filter(m=>(!q||m.message.includes(q)||m.sender_name.includes(q))&&(status==='all'||m.is_read===(status==='read')));value={messages:selected,total:selected.length,unread:messages.filter(m=>!m.is_read).length};}
  else if(name.startsWith('messages/')){if(req.method()==='PATCH')messages[0].is_read=req.postDataJSON().is_read;else if(req.method()==='DELETE'){deletes++;messages.splice(0);}}
  else throw Error('Unexpected route: '+name);
  await route.fulfill({json:value});
 });
 await page.goto(base+'/admin/login');await page.getByRole('button',{name:/Messages/}).click();const inbox=page.getByRole('region',{name:'Messages inbox'});
 await inbox.getByRole('heading',{name:'Browser visitor'}).waitFor();assert.equal(await inbox.locator('script').count(),0);assert((await inbox.locator('.admin-message-body').textContent()).includes('<script>'));assert((await inbox.getByRole('link',{name:'Reply by email'}).getAttribute('href')).startsWith('mailto:visitor@example.com?subject='));
 await inbox.getByRole('button',{name:'Mark read',exact:true}).click();await inbox.getByRole('button',{name:'Mark unread',exact:true}).waitFor();assert(messages[0].is_read);
 await inbox.getByLabel('Search messages').fill('private');await inbox.getByRole('button',{name:'Search',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.admin-inbox')?.getAttribute('aria-busy')||document.querySelector('.admin-inbox').getAttribute('aria-busy')==='false');assert(searches>=3);
 await screenshot(page,{path:'artifacts/contact/inbox-desktop.png'});await page.setViewportSize({width:390,height:844});assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth));await screenshot(page,{path:'artifacts/contact/inbox-mobile.png'});
 page.once('dialog',dialog=>dialog.dismiss());await inbox.getByRole('button',{name:'Delete message'}).click();assert.equal(deletes,0);
 page.once('dialog',dialog=>dialog.accept());await inbox.getByRole('button',{name:'Delete message'}).click();await inbox.getByText('No messages match this view.').waitFor();assert.equal(deletes,1);await page.close();assert.deepEqual(errors,[]);
 console.log('PASS contact browser: desktop/mobile, official cards, error preservation/success reset, safe inbox rendering, read/unread, search, reply link, confirmed deletion. Uses API fixtures, no hosted writes.');
}finally{await browser.close();}
