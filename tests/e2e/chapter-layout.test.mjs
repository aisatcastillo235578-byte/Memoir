import assert from 'node:assert/strict';
import {webkit} from 'playwright-core';
import {launchBrowser,newPage} from '../helpers/browser.mjs';
const engine=process.env.E2E_ENGINE||'chromium',browser=engine==='webkit'?await webkit.launch({headless:true}):await launchBrowser(),base=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
try{
 const page=await newPage(browser,{viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.route('**/__chapter-layout*',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><style>#viewport{position:fixed;inset:0}#page{position:absolute;inset:0;background:#F6EDE1}[hidden]{display:none!important}</style><div id="root"><div id="viewport"><article id="page"></article><div id="surface" hidden></div></div></div><script type="module">
 import {createFolderNavigation} from '/src/navigation/folder-navigation.js';
 const root=document.querySelector('#root'),page=document.querySelector('#page'),viewport=document.querySelector('#viewport'),surface=document.querySelector('#surface');
 let current=-1;const scene={getState:()=>({current,phase:current<0?'idle':'open',zoomed:false}),restore:i=>current=i,select:i=>current=i,zoom(){},close:()=>current=-1,whenSettled:()=>Promise.resolve(true),whenPresented:()=>Promise.resolve(true),suppressPaper(){},holdPresentation(){}};
 // React can preserve a false hidden prop while imperative reverse code has
 // set the actual hidden attribute. Mount the correct ink without touching it.
 const navigation=createFolderNavigation({root,page,viewport,surface,scene,renderPage:id=>queueMicrotask(()=>{page.dataset.chapterId=id;page.innerHTML='<h1 tabindex="-1">2nd Year</h1><p class="editorial-intro">Published chapter description.</p>';}),commit(){}});
 navigation.request({id:'year-2'});window.navigation=navigation;
 </script>`}));
 await page.goto(base+'/__chapter-layout');await page.waitForFunction(()=>document.querySelector('#root').dataset.navigationState==='PAGE_ACTIVE',undefined,{timeout:15000});
 const state=await page.locator('#root').evaluate(el=>({...el.dataset}));assert.equal(state.transitionRecovery,undefined,'The correct mounted chapter must be laid out before morphing, without a timeout recovery: '+state.transitionRecoveryReason);
 assert(await page.getByRole('heading',{name:'2nd Year',exact:true}).isVisible());assert(await page.getByText('Published chapter description.',{exact:true}).isVisible());
 await page.evaluate(()=>window.navigation.dispose());console.log('PASS mounted chapter clears stale hidden state before layout/morph, with no recovery:',engine);
}finally{await browser.close();}
