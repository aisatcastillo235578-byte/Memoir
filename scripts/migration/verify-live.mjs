import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_TEST_EMAIL:email,SUPABASE_TEST_PASSWORD:password}=process.env;
if(!url||!key||!email||!password)throw Error('Live verification requires an existing Supabase project and private local test-account environment variables. No live verification was performed.');
const options={auth:{persistSession:false,autoRefreshToken:false}},anon=createClient(url,key,options),admin=createClient(url,key,options);
try{
 const signIn=await admin.auth.signInWithPassword({email,password});assert.ifError(signIn.error);assert(signIn.data.session);
 const authorized=await admin.rpc('is_memoir_admin');assert.ifError(authorized.error);assert.equal(authorized.data,true,'Account is not manually authorized, or Auth session authorization failed');
 for(const table of ['projects','reflections']){
  const forbidden=await anon.from(table).select('draft');assert(forbidden.error,'Anonymous clients can read draft columns');
  const published=await anon.from(table).select('id,published');assert.ifError(published.error);assert(published.data.every(e=>e.published!==null),'Draft rows leaked');
 }
 const privateFiles=await admin.from('attachments').select('id,storage_path');assert.ifError(privateFiles.error);
 let privateChecked=0;
 for(const file of privateFiles.data){
  const visible=await anon.from('attachments').select('id').eq('id',file.id);assert.ifError(visible.error);
  if(!visible.data.length){assert((await anon.storage.from('memoir-private').createSignedUrl(file.storage_path,60)).error,'Unpublished file can be signed anonymously');assert.ifError((await admin.storage.from('memoir-private').createSignedUrl(file.storage_path,60)).error);privateChecked++;}
 }
 const jwt=signIn.data.session.access_token;assert.ifError((await admin.auth.signOut({scope:'local'})).error);
 const replay=createClient(url,key,{...options,global:{headers:{Authorization:`Bearer ${jwt}`}}});const revoked=await replay.rpc('is_memoir_admin');assert.ifError(revoked.error);assert.equal(revoked.data,false,'Logged-out token retained administrator access');
 console.log(`PASS: live authorized Auth session, public snapshot/draft restrictions, revoked-session denial; ${privateChecked} existing unpublished files checked. No portfolio content changed.`);
 if(!privateChecked)console.log('No unpublished file existed to exercise Storage signing. Upload a private draft image and rerun this check.');
}finally{await admin.auth.signOut({scope:'local'});}
