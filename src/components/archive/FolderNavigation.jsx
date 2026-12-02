import {quadTransform} from '../../utils/quad-transform.js';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import HomePage from '../../pages/HomePage.jsx';
import ChapterPage from '../../pages/ChapterPage.jsx';
import {chapterById} from '../../data/chapters.js';
import {folders} from '../../data/folders.js';
import {createFolderNavigation} from '../../navigation/folder-navigation.js';
import '../../styles/archive-pages.css';

export default function FolderNavigation({initialId,request,onCommit,onReading,onNavigate,onPresentation,portalHost}){
  const root=useRef(null),page=useRef(null),surface=useRef(null),navigation=useRef(null),sceneRef=useRef(null),callbacks=useRef({onCommit,onReading,onNavigate});
  callbacks.current={onCommit,onReading,onNavigate,onPresentation};
  const viewport=useRef(null),[outlet,setOutlet]=useState(null);
  const [pageId,setPageId]=useState(initialId),[ready,setReady]=useState(false),[phase,setPhase]=useState(initialId==='home'?'IDLE':'PAGE_ACTIVE');
  useLayoutEffect(()=>{
    // The monitor first mounts off-document; wait for the App host instead of
    // attaching the destination above its navigation stacking context.
    if(portalHost&&!portalHost.current)return;
    setOutlet(portalHost?.current||root.current.closest('.app')||document.body);
  },[ready,portalHost]);
  useLayoutEffect(()=>{
    if(!outlet)return;
    let navbar;
    const observer=new ResizeObserver(resize);
    function resize(){
      const next=outlet.querySelector('.topbar')||document.querySelector('nav[aria-label="Main navigation"]');
      if(next!==navbar){observer.disconnect();navbar=next;if(navbar)observer.observe(navbar);}
      if(viewport.current)viewport.current.style.top=`${Math.max(0,navbar?.getBoundingClientRect().bottom||0)+12}px`;
    }
    // The global navbar appears after the city intro, well after this scene mounts.
    const mutations=new MutationObserver(resize);mutations.observe(outlet,{childList:true,subtree:true});
    window.addEventListener('resize',resize);resize();
    return()=>{observer.disconnect();mutations.disconnect();window.removeEventListener('resize',resize);};
  },[outlet]);
  useEffect(()=>{
    if(!ready||!outlet)return;
    // Map through the outer CSS3D monitor as well as the folder's own camera.
    const projectPaper=()=>{
      const corners=[...root.current.querySelectorAll('.paper-projection-corner')].map(el=>{const rect=el.getBoundingClientRect();return {x:rect.left,y:rect.top};});
      const matrix=new DOMMatrix(quadTransform(corners,Math.max(1,root.current.clientWidth),Math.max(1,root.current.clientHeight)));
      const bounds=viewport.current.getBoundingClientRect();
      return sceneRef.current.paperQuad()?.map(point=>{const p=matrix.transformPoint(new DOMPoint(point.x,point.y));return {x:p.x/p.w-bounds.left,y:p.y/p.w-bounds.top};});
    };
    const api=createFolderNavigation({scene:sceneRef.current,root:root.current,viewport:viewport.current,projectPaper,page:page.current,surface:surface.current,initialId,renderPage:setPageId,commit:value=>callbacks.current.onCommit(value),onPhase:setPhase,onPresentation:value=>callbacks.current.onPresentation?.(value),onReveal:value=>{outlet.style.setProperty('--page-reveal',value);root.current.querySelector('.persistent-archive').style.opacity=1-value;}});
    navigation.current=api;
    return()=>{navigation.current=null;api.dispose();};
  },[ready,outlet]);
  useEffect(()=>{if(ready&&outlet&&request.serial>0)navigation.current?.request(request);},[request,ready,outlet]);
  const archiveInteractive=!['PAGE_ACTIVE','MORPHING_TO_PAGE','MORPHING_TO_FOLDER'].includes(phase);
  return <div className="folder-navigation" ref={root} data-monitor-interactive>
    <div className="persistent-archive" inert={!archiveInteractive} aria-hidden={phase==='PAGE_ACTIVE'}>
      <HomePage onReady={scene=>{sceneRef.current=scene;setReady(true);}} onSelect={index=>navigation.current?.preview(index)} onStep={value=>navigation.current?.step(value)} onView={index=>callbacks.current.onNavigate(folders[index].route)} onZoomOut={()=>navigation.current?.zoomOutPreview()} onClose={()=>callbacks.current.onNavigate('home')}/>
    </div>
    {[[0,0],[100,0],[100,100],[0,100]].map(([left,top],i)=><span key={i} className="paper-projection-corner" aria-hidden="true" style={{left:`${left}%`,top:`${top}%`}}/>)}
    {outlet&&createPortal(<div ref={viewport} className="editorial-viewport" data-active={['PAGE_ACTIVE','MORPHING_TO_PAGE','MORPHING_TO_FOLDER'].includes(phase)}>
    <div className="journey-page" ref={page} role="article" aria-label={chapterById(pageId).title} hidden={pageId==='home'} onScroll={event=>{const el=event.currentTarget;callbacks.current.onReading(el.scrollHeight<=el.clientHeight?100:el.scrollTop/(el.scrollHeight-el.clientHeight)*100);}}>
      {pageId!=='home'&&<ChapterPage chapter={chapterById(pageId)} onNavigate={id=>callbacks.current.onNavigate(id)}/>}
    </div>
    <div ref={surface} className="folder-page-morph" hidden aria-hidden="true"/>
    </div>,outlet)}
    <span className="sr-only" role="status" aria-live="polite">{phase==='PAGE_ACTIVE'?`${chapterById(pageId).label} page open`:phase==='IDLE'?'Home archive ready':phase.replaceAll('_',' ').toLowerCase()}</span>
  </div>;
}
