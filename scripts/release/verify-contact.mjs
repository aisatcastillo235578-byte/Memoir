// Explicit live release check: one clearly tagged test notification to the
// owner's configured Gmail, then delete only the temporary test inbox record.
// No screenshots/traces or credentials/private message bodies are logged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startServer} from '../../server/index.mjs';
import {launchBrowser,newPage} from '../../tests/helpers/browser.mjs';
const base='http://127.0.0.1:4440',other='http://127.0.0.1:4441',tag=`MEMOIR release verification ${Date.now()}`;
const body=`${tag}. This is an authorized production-readiness test of Contact, private inbox persistence, and the email notification. No reply is needed.`;
let one,two,browser,page,id,csrf,stage='configuration',complete=false;
try{
 assert(process.env.SUPABASE_TEST_EMAIL&&process.env.SUPABASE_TEST_PASSWORD&&process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL);
 one=startServer({port:4440,origin:base,production:false});two=startServer({port:4441,origin:other,production:false});
 await Promise.all([one,two].map(({server})=>server.listening?null:new Promise(resolve=>server.once('listening',resolve))));
 browser=await launchBrowser();page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});
 let submitted;
 page.on('request',req=>{if(new URL(req.url()).pathname==='/api/contact'&&req.method()==='POST')submitted=req.postDataJSON();});
 stage='public contact form';await page.goto(base+'/#/contact');const send=page.getByRole('button',{name:'Send message',exact:true});await send.waitFor();
 await page.getByLabel('YOUR NAME',{exact:true}).fill('MEMOIR release test');await page.getByLabel('EMAIL ADDRESS',{exact:true}).fill('release-verification@example.com');
 // Purposeful form-entry pacing satisfies the existing one-second anti-bot
 // challenge. It is not a layout/animation readiness delay.
 await page.getByLabel('YOUR MESSAGE',{exact:true}).pressSequentially(body,{delay:12});await send.click();
 await page.getByText('Your message has been saved. Thank you for getting in touch.',{exact:true}).waitFor({timeout:30000});
 assert.equal(await page.getByLabel('YOUR MESSAGE',{exact:true}).inputValue(),'');
 stage='independent backend duplicate';const duplicate=await page.request.post(other+'/api/contact',{headers:{Origin:other},data:submitted});assert.equal(duplicate.status(),200);
 const invalid=await page.request.post(base+'/api/contact',{headers:{Origin:base},data:{...submitted,email:'invalid'}});assert.equal(invalid.status(),400);
 const forbidden=await page.request.get(base+'/api/admin/messages');assert.equal(forbidden.status(),401);
 stage='real administrator login';await page.goto(base+'/admin/login');await page.getByLabel('Email address',{exact:true}).fill(process.env.SUPABASE_TEST_EMAIL);await page.getByLabel('Password',{exact:true}).fill(process.env.SUPABASE_TEST_PASSWORD);await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByRole('heading',{name:'1st Year',exact:true}).waitFor();
 const session=await page.request.get(base+'/api/admin/session');csrf=(await session.json()).csrf;
 stage='persisted inbox';await page.getByRole('button',{name:/^Messages/}).click();await page.getByLabel('Search messages',{exact:true}).fill(tag);await page.getByRole('button',{name:'Search',exact:true}).click();
 const card=page.locator('.admin-message-list article').filter({hasText:tag});await card.waitFor();assert.equal(await card.count(),1);assert(await card.getByText(body,{exact:true}).isVisible());
 const lookup=await page.request.get(base+'/api/admin/messages?q='+encodeURIComponent(tag)),record=(await lookup.json()).messages;assert.equal(record.length,1);id=record[0].id;assert.equal(record[0].notification_status,'sent','Resend must accept the actual notification');
 stage='read/unread and reply';await card.getByRole('button',{name:'Mark read',exact:true}).click();await card.getByRole('button',{name:'Mark unread',exact:true}).waitFor();await card.getByRole('button',{name:'Mark unread',exact:true}).click();await card.getByRole('button',{name:'Mark read',exact:true}).waitFor();
 assert((await card.getByRole('link',{name:'Reply by email'}).getAttribute('href')).startsWith('mailto:release-verification@example.com?'));
 stage='delete temporary record';page.once('dialog',dialog=>dialog.accept());await card.getByRole('button',{name:'Delete message',exact:true}).click();await card.waitFor({state:'detached'});
 const check=await page.request.get(base+'/api/admin/messages?q='+encodeURIComponent(tag));assert.equal((await check.json()).messages.length,0);id=null;
 stage='logout';await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Your private archive.',exact:true}).waitFor();assert.equal((await page.request.get(base+'/api/admin/messages')).status(),401);
 complete=true;fs.mkdirSync('artifacts/release',{recursive:true});fs.writeFileSync('artifacts/release/live-contact.json',JSON.stringify({complete,tag,actualSupabase:true,resendAccepted:true,gmailReceiptVerified:false,tests:['actual mobile contact form','server validation','independent backend duplicate prevention','anonymous rejection','real administrator login','Supabase inbox persistence','read/unread','mailto reply','test-only confirmed deletion','logout'],existingRecordsModified:false},null,2));
 console.log(JSON.stringify({complete,tag,resendAccepted:true,note:'Verify this exact tag in Gmail separately; provider acceptance alone is not inbox receipt.'}));
}catch{console.error(`Live contact release check failed during ${stage}. Credentials and inbox bodies are not logged.`);process.exitCode=1;}
finally{
 if(id&&page&&csrf){try{const result=await page.request.delete(`${base}/api/admin/messages/${id}`,{headers:{Origin:base,'x-csrf-token':csrf}});if(!result.ok())throw Error();}catch{console.error('Temporary release message cleanup needs attention; publication must wait.');process.exitCode=1;}}
 if(page&&csrf)try{await page.request.post(base+'/api/admin/logout',{headers:{Origin:base,'x-csrf-token':csrf},data:{}});}catch{}
 await browser?.close();for(const instance of [one,two])if(instance)await new Promise(resolve=>instance.server.close(resolve));
}
