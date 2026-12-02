import {useEffect,useRef} from 'react';
import {chapterById} from '../data/chapters.js';

// Stable history listeners always invoke the current navigation callback.
export function useHashNavigation(onNavigate,requestRef){
 const navigate=useRef(onNavigate);navigate.current=onNavigate;
 useEffect(()=>{
  const historyChanged=()=>{const id=chapterById(location.hash.replace(/^#\/?/,'')||'home').id;if(requestRef.current.id===id&&requestRef.current.mode==='pop')return;navigate.current(id,'pop');};
  window.addEventListener('popstate',historyChanged);window.addEventListener('hashchange',historyChanged);
  return()=>{window.removeEventListener('popstate',historyChanged);window.removeEventListener('hashchange',historyChanged);};
 },[requestRef]);
}
