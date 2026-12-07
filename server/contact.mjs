import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {fail} from './content.mjs';

const recipient='aisat.castillo235578@gmail.com';
export function validateMessage(value){
 const clean={};
 for(const [key,max] of [['name',100],['email',254],['message',5000]]){
  if(typeof value[key]!=='string')fail(400,'Enter your name, email, and message.');
  clean[key]=value[key].trim().normalize('NFC');
  if(!clean[key]||clean[key].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(clean[key]))fail(400,`Check your ${key} (maximum ${max} characters).`);
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)||/[\r\n]/.test(clean.name+clean.email))fail(400,'Enter a valid email address.');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.submissionId||''))fail(400,'Refresh the form and try again.');
 return {...clean,email:clean.email.toLowerCase(),submissionId:value.submissionId};
}
export function createContactService({db,secret,resendKey=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM_EMAIL,fetchImpl=fetch,now=Date.now}={}){
 const hash=value=>createHmac('sha256',secret).update(value).digest('hex');
 const check=result=>{if(result.error)fail(503,'The message service is unavailable. Please try again or use Email.');return result.data;};
 const rpc=async(name,args)=>{const query=db.rpc(name,args);return await (query.abortSignal?query.abortSignal(AbortSignal.timeout(8000)):query);};
 return {
  async challenge(){
   if(!db)fail(503,'The message service is unavailable. Please use Email.');
   if(check(await rpc('contact_form_ready'))!==true)fail(503,'The message service is unavailable. Please use Email.');
   const payload=`${now()}.${randomBytes(16).toString('hex')}`;
   return {challenge:`${payload}.${hash('challenge:'+payload)}`};
  },
  async submit(value,ip){
   if(!db)fail(503,'The message service is unavailable. Please use Email.');
   const parts=typeof value.challenge==='string'?value.challenge.split('.'):[],payload=parts.slice(0,2).join('.'),signature=Buffer.from(parts[2]||'');
   const expected=Buffer.from(hash('challenge:'+payload)),age=now()-Number(parts[0]);
   if(parts.length!==3||signature.length!==expected.length||!timingSafeEqual(signature,expected)||!Number.isFinite(age)||age<1000||age>1800000)fail(400,'Please refresh the message form and try again.');
   if(value.website)fail(400,'The message could not be accepted. Please use Email.');
   const data=validateMessage(value);
   const result=check(await rpc('accept_contact_message',{p_id:data.submissionId,p_name:data.name,p_email:data.email,p_message:data.message,p_ip:hash('contact-ip:'+ip),p_fingerprint:hash('contact-body:'+JSON.stringify([data.name,data.email,data.message]))}));
   if(result.status==='limited')fail(429,'Too many messages. Please try again in an hour.');
   if(result.status==='conflict')fail(409,'This submission changed. Refresh the form and try again.');
   if(result.status!=='ok')fail(503,'Your message could not be confirmed. Please try again.');
   if(result.created&&resendKey&&from){
    let delivered=false;
    try{
     const response=await fetchImpl('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(7000),headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json','Idempotency-Key':`memoir-contact/${result.id}`},body:JSON.stringify({from,to:[recipient],reply_to:data.email,subject:'New MEMOIR contact message',text:`From: ${data.name}\nEmail: ${data.email}\n\n${data.message}\n\nRead and manage this message in your private MEMOIR inbox.`})});
     delivered=response.ok;
    }catch{/* The committed inbox message remains available even when email fails. */}
    // Notification bookkeeping cannot turn a committed message into a failed submission.
    try{await rpc('record_contact_notification',{p_id:result.id,p_status:delivered?'sent':'failed'});}catch{/* Admin inbox is the source of truth. */}
   }
   return {ok:true,message:'Your message has been saved. Thank you for getting in touch.'};
  },
 };
}
