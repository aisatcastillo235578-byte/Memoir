import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {createFolderScene} from '../three/folder-scene.js';
import {folders} from '../data/folders.js';
import {prefetchPublishedArchive} from '../hooks/usePublishedChapter.js';
import '@fontsource/archivo-black/400.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/700.css';
import '@fontsource/instrument-serif/400-italic.css';
import '../styles/folders.css';

export default function HomePage(props={}){
  const host=useRef(null),api=useRef(null);
  const callbacks=useRef(props);callbacks.current=props;
  const [compact,setCompact]=useState(false);
  useEffect(()=>{const element=host.current.parentElement;const observer=new ResizeObserver(()=>setCompact(element.clientWidth<=760||(element.clientWidth<=1024&&(element.clientWidth/(element.parentElement?.clientHeight||element.clientHeight)<1.05||(element.parentElement?.clientHeight||element.clientHeight)<600))));observer.observe(element);return()=>observer.disconnect();},[]);
  const [state,setState]=useState({selected:-1,phase:'idle',zoomed:false,fallback:false});
  const savedScroll=useRef(null);
  useLayoutEffect(()=>{
    if(!compact)return;
    const scroller=host.current.parentElement.parentElement,panel=host.current.parentElement.querySelector('.mobile-folder-preview');
    if(state.phase==='picking'&&savedScroll.current===null)savedScroll.current=scroller.scrollTop;
    if(panel&&(panel.offsetTop<scroller.scrollTop||panel.offsetTop+panel.offsetHeight>scroller.scrollTop+scroller.clientHeight))scroller.scrollTop=Math.max(0,panel.offsetTop-12);
    if(state.phase==='idle'&&savedScroll.current!==null){scroller.scrollTop=savedScroll.current;savedScroll.current=null;}
  },[compact,state.phase,state.selected]);
  const [paper]=useState(()=>{const el=document.createElement('div');el.className='folder-paper';return el;});
  useEffect(()=>{
    prefetchPublishedArchive();
    const controlled=!!callbacks.current.onSelect;
    const scene=createFolderScene(host.current,paper,setState,controlled?{select:index=>callbacks.current.onSelect(index),step:value=>callbacks.current.onStep?.(value),escape:()=>callbacks.current.onClose?.()}:{});api.current=scene;callbacks.current.onReady?.(scene);
    return()=>{api.current=null;scene.dispose();};
  },[paper]);
  useEffect(()=>{
    if(state.phase==='open'&&document.activeElement?.closest('.archive-keyboard'))(host.current.parentElement.querySelector('.mobile-folder-preview button')||paper.querySelector('button'))?.focus({preventScroll:true});
  },[state.phase,state.selected,paper]);
  const item=folders[state.selected],words=item?.heading.split(' ')||[],last=words.pop();
  const content=item&&<div className={`folder-copy${item.subtitle?' folder-copy--chapter':''}`}><span className="folder-eyebrow">{item.number} / {item.label}</span>{item.subtitle?<><h2>{item.heading}</h2><div className="folder-subtitle"><em>{item.subtitle}</em></div></>:<h2>{words.join(' ')} <em>{last}</em></h2>}<p>{item.description}</p><div className="folder-buttons"><button onClick={()=>props.onView?props.onView(state.selected):api.current?.zoom(true)} aria-pressed={state.zoomed}>View Folder <span aria-hidden="true">↗</span></button><button onClick={()=>props.onZoomOut?props.onZoomOut():api.current?.zoom(false)}>Zoom Out <span aria-hidden="true">↙</span></button></div></div>;
  return <section className="folder-hero" aria-label="MEMOIR interactive archive" data-monitor-interactive data-phase={state.phase} data-selected={item?.id||''} data-zoomed={state.zoomed} data-fallback={state.fallback}>
    <div className="archive-stage" ref={host}/>
    <header className="archive-heading"><span className="archive-kicker">MEMOIR / PERSONAL ARCHIVE</span><h1>My College<br/>Journey Forders.</h1><p>Pick a chapter. Let curiosity do the lifting.</p></header>
    <div className="archive-word" aria-hidden="true">JOURNEY</div>
    <div className="archive-caption"><span>COLLEGE YEARS & BEYOND</span><span>01 — {String(folders.length).padStart(2,'0')}</span></div>
    <nav className="archive-keyboard" aria-label="Choose an archive folder">{folders.map((f,i)=><button key={f.id} aria-label={`Open ${f.label} folder`} aria-pressed={state.selected===i} onClick={()=>props.onSelect?props.onSelect(i):api.current?.select(i)} onFocus={()=>api.current?.highlight(i)} onBlur={()=>api.current?.highlight(-1)}>{f.label}</button>)}</nav>
    {item&&<button className="archive-return" aria-label="Return folder to pile" onClick={()=>props.onClose?props.onClose():api.current?.close()}>Return folder <span aria-hidden="true">↙</span></button>}
    <span className="archive-status" role="status" aria-live="polite">{state.phase==='open'?`${item?.label} folder open`:state.phase==='idle'?'Choose a folder':`${state.phase==='returning'?'Returning':'Opening'} ${item?.label||'folder'}`}</span>
    {createPortal(item&&(!(compact||state.fallback)||state.phase!=='open')&&content,paper)}
    {item&&(compact||state.fallback)&&state.phase==='open'&&<div className="mobile-folder-preview" role="region" aria-label={`${item.label} folder preview`}>{content}</div>}
  </section>;
}
