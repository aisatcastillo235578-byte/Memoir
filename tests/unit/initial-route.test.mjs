import assert from 'node:assert/strict';
import {normalizeInitialRoute} from '../../src/navigation/initial-route.js';
for(const id of ['home','year-1','year-2','year-3','year-4','ojt','about','contact','reflection'])for(const suffix of ['','/']){
 let value;normalizeInitialRoute({pathname:`/${id}${suffix}`,search:'?memoirDebug=1',hash:''},{replaceState:(_,__,url)=>value=url});assert.equal(value,`/?memoirDebug=1#/${id}`);
}
for(const location of [{pathname:'/admin/login',hash:''},{pathname:'/api/contact',hash:''},{pathname:'/',hash:''},{pathname:'/contact',hash:'#/about'}])normalizeInitialRoute(location,{replaceState(){throw Error('Existing/unknown route must remain unchanged');}});
console.log('PASS direct route normalization: all public chapters, trailing slash, diagnostics query, existing hash, admin/API exclusions');
