import assert from 'node:assert/strict';
import sharp from 'sharp';
import {launchBrowser,newPage,screenshot} from '../helpers/browser.mjs';
import fs from 'node:fs';
const browser=await launchBrowser(),page=await newPage(browser,{viewport:{width:1200,height:850}});
const entries=[],media=[],uploads=[],errors=[];let loggedIn=false,serial=0;
const session={email:'browser@example.test',csrf:'test-csrf',backend:'supabase',maxUpload:3*1024*1024};
const png=await sharp({create:{width:40,height:30,channels:3,background:'#e27657'}}).png().toBuffer();
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/admin/**',async route=>{
 const req=route.request(),url=new URL(req.url()),name=url.pathname.slice('/api/admin/'.length),method=req.method();let status=200,data={ok:true};
 if(name==='session'){status=loggedIn?200:401;data=loggedIn?session:{error:'Sign in'};}
 else if(name==='login'){loggedIn=true;data=session;}
 else if(name==='logout'){loggedIn=false;}
 else if(name==='messages')data={messages:[],total:0,unread:0};
 else if(name==='content'&&method==='GET')data={entries,media};
 else if(name==='media'&&method==='POST'){
  uploads.push({headers:req.headers(),bytes:req.postDataBuffer()});const id=(++serial).toString(16).padStart(32,'0');media.push({id,mime:req.headers()['x-memoir-upload-type']==='application/pdf'?'application/pdf':'image/webp'});data={id};status=201;
 }else if(name==='content'&&method==='POST'){const body=req.postDataJSON(),id=(++serial).toString(16).padStart(32,'0');entries.push({...body,id,draft:body.data,revision:1,published:null,position:0});data={id};status=201;}
 else if(name.startsWith('content/')){const row=entries.find(e=>e.id===name.split('/')[1]);if(name.endsWith('/publish')){row.published=structuredClone(row.draft);row.revision++;}else if(method==='PUT'){row.draft=req.postDataJSON().data;row.revision++;}}
 else throw Error('Unexpected browser fixture request: '+name);
 await route.fulfill({status,json:data});
});
await page.route('**/media/*',route=>route.fulfill({contentType:'image/png',body:png}));
try{
 await page.goto((process.env.TEST_BASE_URL||'http://127.0.0.1:5173')+'/admin/login');
 await page.getByLabel('Email address',{exact:true}).fill(session.email);await page.getByLabel('Password',{exact:true}).fill('test-password-only');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByRole('heading',{name:'1st Year',exact:true}).waitFor();assert(await page.getByRole('button',{name:'Reflections',exact:true}).isVisible());
 await page.getByLabel('Title',{exact:true}).fill('Cloud browser fixture');
 await page.getByLabel('Upload images',{exact:true}).setInputFiles({name:'image.png',mimeType:'image/png',buffer:png});await page.getByRole('status').filter({hasText:'Images uploaded privately'}).waitFor();
 const pdf=Buffer.from('%PDF-1.7\nfixture\n%%EOF');await page.getByLabel('Upload PDF attachments').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:pdf});await page.getByRole('status').filter({hasText:'Files uploaded privately'}).waitFor();
 assert.equal(uploads.length,2);assert(uploads.every(u=>u.headers['content-type']==='application/octet-stream'));assert.equal(uploads[0].headers['x-memoir-upload-type'],'image/png');assert(uploads[0].bytes.equals(png));assert(uploads[1].bytes.equals(pdf));
 await page.getByRole('button',{name:'Save draft',exact:true}).click();await page.getByRole('status').filter({hasText:'Draft saved'}).waitFor();assert.equal(entries[0].draft.attachments.length,1);assert.equal(entries[0].draft.images.length,1);
 await page.getByRole('button',{name:'Preview',exact:true}).click();assert(await page.getByRole('article',{name:'Unpublished preview'}).getByText('Cloud browser fixture',{exact:true}).isVisible());
 await page.getByRole('button',{name:'Publish',exact:true}).click();await page.getByRole('status').filter({hasText:'Published.'}).waitFor();assert.equal(entries[0].published.attachments.length,1);
 await page.getByRole('button',{name:'Reflections',exact:true}).click();await page.getByLabel('Title',{exact:true}).fill('Year reflection fixture');await page.getByRole('button',{name:'Add paragraph',exact:true}).click();await page.getByLabel('Text',{exact:true}).fill('A browser-only test reflection.');
 await page.getByRole('button',{name:'Publish',exact:true}).click();await page.getByRole('status').filter({hasText:'Published.'}).waitFor();assert.equal(entries[1].kind,'reflection');assert.equal(entries[1].published.body[0].text,'A browser-only test reflection.');
 await page.setViewportSize({width:390,height:844});assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth));fs.mkdirSync('artifacts/supabase-admin',{recursive:true});await screenshot(page,{path:'artifacts/supabase-admin/mobile-reflection.png'});
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('heading',{name:'Your private archive.'}).waitFor();assert.deepEqual(errors,[]);
 console.log('PASS: Supabase-mode admin browser contracts: binary upload bytes/headers, PDF selection and saving, draft preview/publish, rich yearly reflection, mobile, logout. API fixture; not a live cloud test.');
}finally{await browser.close();}
