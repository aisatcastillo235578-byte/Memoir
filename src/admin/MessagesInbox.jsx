import React,{useEffect,useState,useRef} from 'react';
import {request} from './api.js';

export default function MessagesInbox({csrf,onCount,onUnauthorized}){
 const [result,setResult]=useState({messages:[],total:0,unread:0}),[query,setQuery]=useState(''),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[offset,setOffset]=useState(0),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const sequence=useRef(0),mutation=useRef(false);
 async function load(){
  const version=++sequence.current;setBusy(true);setError('');
  try{const data=await request(`messages?${new URLSearchParams({q:search,status:filter,offset})}`);if(version===sequence.current){setResult(data);onCount(data.unread);}}
  catch(e){if(version===sequence.current){setError(e.message);if(e.status===401)onUnauthorized();}}
  finally{if(version===sequence.current)setBusy(false);}
 }
 useEffect(()=>{load();return()=>{sequence.current++;};},[search,filter,offset]);
 async function change(message,remove=false){
  if(mutation.current)return;if(remove&&!window.confirm(`Permanently delete the message from ${message.sender_name}?`))return;
  mutation.current=true;setBusy(true);setError('');
  try{await request(`messages/${message.id}`,{method:remove?'DELETE':'PATCH',csrf,...(!remove?{data:{is_read:!message.is_read}}:{})});await load();}
  catch(e){setError(e.message);if(e.status===401)onUnauthorized();}finally{mutation.current=false;setBusy(false);}
 }
 return <section className="admin-inbox" aria-label="Messages inbox" aria-busy={busy}>
  <p role="status">{result.unread} unread {result.unread===1?'message':'messages'}</p>
  <form className="admin-inbox-tools" onSubmit={e=>{e.preventDefault();setOffset(0);setSearch(query.trim());}}><label>Search messages<input type="search" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name, email, or message"/></label><button disabled={busy}>Search</button><label>Show<select value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setOffset(0);}}><option value="all">All messages</option><option value="unread">Unread</option><option value="read">Read</option></select></label><button type="button" disabled={busy} onClick={load}>Refresh inbox</button></form>
  {error&&<p role="alert" className="admin-error">{error}</p>}
  {!error&&!result.messages.length&&<p>{busy?'Opening your inbox…':'No messages match this view.'}</p>}
  <ol className="admin-message-list">{result.messages.map(message=><li key={message.id}><article className={message.is_read?'':'message-unread'}><header><div><h2>{message.sender_name}</h2><a href={`mailto:${message.email}`}>{message.email}</a></div><div><span>{message.is_read?'Read':'Unread'}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time></div></header><p className="admin-message-body">{message.message}</p><p className="admin-muted">Email notification: {message.notification_status==='sent'?'Accepted by email provider':message.notification_status==='failed'?'Failed; message is saved here':'Not configured'}</p><footer><button disabled={busy} onClick={()=>change(message)}>Mark {message.is_read?'unread':'read'}</button><a className="admin-reply" href={`mailto:${message.email}?subject=${encodeURIComponent('Re: Your MEMOIR message')}`}>Reply by email</a><button disabled={busy} onClick={()=>change(message,true)}>Delete message</button></footer></article></li>)}</ol>
  <nav className="admin-inbox-pagination" aria-label="Inbox pages"><button disabled={busy||offset===0} onClick={()=>setOffset(Math.max(0,offset-25))}>Previous</button><span>{result.total?`${offset+1}–${Math.min(offset+25,result.total)} of ${result.total}`:'0 messages'}</span><button disabled={busy||offset+25>=result.total} onClick={()=>setOffset(offset+25)}>Next</button></nav>
 </section>;
}
