import React,{useEffect,useRef,useState} from 'react';

export default function ContactForm(){
 const [challenge,setChallenge]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(false);
 const submission=useRef(crypto.randomUUID()),previous=useRef(''),lock=useRef(false),form=useRef(null);
 async function prepare(signal){
  setLoading(true);
  try{const response=await fetch('/api/contact/challenge',{cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000)});const value=await response.json();if(!response.ok)throw Error(value.error||'The message form is unavailable. Please use Email.');setChallenge(value.challenge);setStatus('');setError(false);}
  catch(e){if(e.name!=='AbortError'){setChallenge('');setError(true);setStatus('The message form is temporarily unavailable. Please use Email or retry.');}}
  finally{if(!signal?.aborted)setLoading(false);}
 }
 useEffect(()=>{const controller=new AbortController();prepare(controller.signal);return()=>controller.abort();},[]);
 async function submit(event){
  event.preventDefault();if(lock.current||!challenge)return;
  lock.current=true;setBusy(true);setStatus('Saving your message…');setError(false);
  try{
   const fields=Object.fromEntries(new FormData(form.current));
   const payload=JSON.stringify(fields);if(previous.current&&previous.current!==payload)submission.current=crypto.randomUUID();previous.current=payload;
   const response=await fetch('/api/contact',{method:'POST',signal:AbortSignal.timeout(28000),headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,challenge,submissionId:submission.current})});
   const value=await response.json();if(!response.ok)throw Error(value.error||'Your message could not be saved. Please try again.');
   form.current.reset();submission.current=crypto.randomUUID();setStatus(value.message);setError(false);
  }catch(e){setError(true);setStatus(e.message||'Connection interrupted. Your text is kept; try again.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <form ref={form} aria-describedby="message-delivery-status" aria-busy={busy} onSubmit={submit}>
  <label>YOUR NAME<input name="name" autoComplete="name" required maxLength={100} placeholder="Enter your name" readOnly={busy}/></label>
  <label>EMAIL ADDRESS<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="Enter your email" readOnly={busy}/></label>
  <label>YOUR MESSAGE<textarea name="message" required maxLength={5000} placeholder="Tell me what’s on your mind…" rows={4} readOnly={busy}/></label>
  <div className="contact-trap" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
  <button type="submit" disabled={busy||loading||!challenge}>{busy?'Saving message…':loading?'Opening message form…':'Send message'}</button>
  <p id="message-delivery-status" role={error?'alert':'status'}>{status||'Your message will be saved privately in the MEMOIR inbox.'}</p>
  {!loading&&(!challenge||error)&&<button type="button" className="contact-retry" disabled={busy} onClick={()=>prepare()}>Refresh message form</button>}
 </form>;
}
