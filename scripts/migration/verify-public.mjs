import {createClient} from '@supabase/supabase-js';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {assertPublishableKey} from '../../server/supabase-config.mjs';

export async function verifyPublic({url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY,clientFactory=createClient}={}){
 if(!url||!key)throw Error('Public Supabase configuration is missing.');
 assertPublishableKey(key);
 const anon=clientFactory(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const passed=[];
 const ensure=(condition,label)=>{if(!condition)throw Error('Public verification failed: '+label);passed.push(label);};
 const settings=await fetch(new URL('/auth/v1/settings',url),{headers:{apikey:key},signal:AbortSignal.timeout(15000)});
 ensure(settings.ok&&(await settings.json()).disable_signup===true,'public signup disabled');
 const chapters=await anon.from('chapters').select('id,position').order('position');
 ensure(!chapters.error&&JSON.stringify(chapters.data.map(c=>c.id))===JSON.stringify(['year-1','year-2','year-3','year-4','ojt','about','contact']),'seven initialized chapters in order');
 for(const table of ['projects','reflections']){
  const draft=await anon.from(table).select('draft');ensure(draft.error?.code==='42501',table+' draft column denied');
  const result=await anon.from(table).select('id,published');ensure(!result.error&&result.data.every(r=>r.published!==null),table+' published-only rows');
 }
 for(const table of ['administrators','login_attempts']){
  const result=await anon.from(table).select('*');ensure(result.error?.code==='42501',table+' private table denied');
 }
 // An invalid key cannot consume a budget even if a regression accidentally grants EXECUTE.
 const budget=await anon.rpc('consume_login_budget',{p_key:'invalid-verification-key'});
 ensure(budget.error?.code==='42501','anonymous login-budget execution denied');
 const admin=await anon.rpc('is_memoir_admin');ensure(admin.error?.code==='42501','anonymous admin predicate execution denied');
 return {scope:'public hosted API only; administrator, Storage writes and data integrity not yet verified',passed};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 verifyPublic().then(report=>console.log(JSON.stringify(report,null,2))).catch(()=>{console.error('Public hosted verification failed. No credentials or response bodies were printed.');process.exitCode=1;});
}
