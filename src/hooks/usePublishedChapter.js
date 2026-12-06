import {useEffect,useState} from 'react';
let current=null,pending=null,lastFetch=0,error='';
const listeners=new Set();
export async function prefetchPublishedArchive(force=false){
 if(pending)return pending;
 if(!force&&current&&Date.now()-lastFetch<30000)return;
 pending=fetch('/api/content',{cache:'no-store',credentials:'same-origin'}).then(async response=>{
  if(!response.ok)throw Error('Archive unavailable');const data=await response.json();if(!data.chapters)throw Error('Invalid archive response');current=data.chapters;lastFetch=Date.now();error='';
 }).catch(()=>{error='The archive connection is unavailable. Saved content will stay visible; please try again shortly.';}).finally(()=>{pending=null;listeners.forEach(fn=>fn({data:current,error,loading:false}));});return pending;
}
export default function usePublishedChapter(chapter){
 const [state,setState]=useState({data:current,error,loading:!current});const data=state.data;
 // Keep a warm snapshot on screen, but revalidate each destination. A recent
 // cache must not conceal an item published in another admin/browser tab.
 useEffect(()=>{listeners.add(setState);setState({data:current,error,loading:!current});prefetchPublishedArchive(true);const focus=()=>prefetchPublishedArchive(true),timer=setInterval(focus,60000);window.addEventListener('focus',focus);return()=>{listeners.delete(setState);clearInterval(timer);window.removeEventListener('focus',focus);};},[chapter.id]);
 const published=data?.[chapter.id];
 // Authoring prompts remain in the repository, never in the public archive.
 const sections=chapter.sections.filter(section=>!/^Draft\b/i.test(section.body||''));
 if(!published)return {...chapter,sections,draft:false,archiveError:state.error,archiveLoading:state.loading};
 return {...chapter,draft:false,archiveError:state.error,archiveLoading:false,sections:[],managedAbout:published.about,archive:{...chapter.archive,projects:published.projects,memories:published.memories,reflections:published.reflections,experiences:[],achievements:[],lessons:[]}};
}
