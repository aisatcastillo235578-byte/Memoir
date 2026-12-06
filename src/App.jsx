import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import Icon from './components/ui/Icon.jsx';
import SiteHeader from './layouts/SiteHeader.jsx';
import WelcomePage from './pages/WelcomePage.jsx';
import ReaderToolbar from './components/reader/ReaderToolbar.jsx';
import JourneyProgress from './components/navigation/JourneyProgress.jsx';
import {useHashNavigation} from './hooks/useHashNavigation.js';
import {createPortal} from 'react-dom';
import {createExperience} from './three/experience.js';
import FolderNavigation from './components/archive/FolderNavigation.jsx';
import {chapterById,journeys} from './data/chapters.js';
import '@fontsource/italianno/400.css';
import '@fontsource/inria-serif/700.css';
import './styles/base.css';
import './styles/glass.css';
import './styles/themes.css';
import './styles/monitor.css';
import './styles/memoir-brand.css';
import './styles/mobile-adaptive.css';

const initialId=location.hash.replace(/^#\/?/,'')||'home';
const readTheme=()=>{try{return localStorage.getItem('btc-theme')==='day'?'day':'night';}catch{return 'night';}};


export default function App(){
 const host=useRef(null),controller=useRef(null),activeRef=useRef(chapterById(initialId)),initialPending=useRef(initialId!=='home');
 const [active,setActive]=useState(activeRef.current),[stage,setStage]=useState('loading'),[progress,setProgress]=useState(0),[error,setError]=useState(''),[theme,setTheme]=useState(readTheme),[reading,setReading]=useState(0),[simple,setSimple]=useState(initialId!=='home'),[menu,setMenu]=useState(false),[fullView,setFullView]=useState(false);
 const reader=useRef(null),app=useRef(null);
 const [editorial,setEditorial]=useState(initialId!=='home');
 const [archiveMounted,setArchiveMounted]=useState(initialId!=='home');
 useEffect(()=>{if(simple||['city','room','fallback'].includes(stage))setArchiveMounted(true);},[simple,stage]);
 const [navigationRequest,setNavigationRequest]=useState({id:activeRef.current.id,serial:0,mode:'initial'});
 const requestRef=useRef(navigationRequest);
 const [screenElement]=useState(()=>{const element=document.createElement('div');element.className='monitor-surface';return element;});
 const [readerShown,setReaderShown]=useState(false);
 const [sceneAttempt,setSceneAttempt]=useState(0),retryRequested=useRef(false),pending3D=useRef(false);
 const [portrait,setPortrait]=useState(()=>matchMedia('(max-width:760px)').matches);
 const fallback=stage==='fallback'||simple;
 const monitorRect=useRef(null);
 function updateToolbarClearance(rect=monitorRect.current){
  if(!rect)return;
  monitorRect.current=rect;
  const header=app.current?.querySelector('.topbar');
  const expanded=app.current?.classList.contains('monitor-fullscreen');
  const scale=rect.width/screenElement.clientWidth;
  const clearance=header&&!expanded&&scale>0?Math.max(0,header.getBoundingClientRect().bottom+12-rect.top)/scale:0;
  screenElement.style.setProperty('--toolbar-clearance',`${clearance.toFixed(2)}px`);
 }
 useLayoutEffect(()=>{
  updateToolbarClearance();
  const observer=new ResizeObserver(()=>updateToolbarClearance());
  const header=app.current?.querySelector('.topbar');
  if(header)observer.observe(header);
  return()=>observer.disconnect();
 },[stage,fullView,fallback,portrait,editorial]);
 const simpleRef=useRef(simple);simpleRef.current=simple;
 useEffect(()=>{
  let api;try{api=createExperience(host.current,{initialChapter:activeRef.current,initialTheme:theme,screenElement,progress:setProgress,stage:next=>{setStage(next);if(next==='room'&&initialPending.current){initialPending.current=false;api?.choose(activeRef.current);}},rect:updateToolbarClearance,reader:setReaderShown,error:e=>{setError(typeof e==='string'?e:e.message);setFullView(false);setStage('fallback');},ready:()=>{if(retryRequested.current){retryRequested.current=false;const expanded=matchMedia('(max-width:760px)').matches;setSimple(false);setFullView(expanded);api?.choose(activeRef.current,{openHome:true,fullView:expanded});}else if(pending3D.current){pending3D.current=false;initialPending.current=false;const expanded=matchMedia('(max-width:760px)').matches;setSimple(false);setFullView(expanded);api?.choose(activeRef.current,{openHome:true,fullView:expanded});}else if(simpleRef.current){initialPending.current=false;api?.suspend();app.current?.appendChild(screenElement);}},monitorClick:openMonitor});controller.current=api;}catch(e){setError(e.message);setStage('fallback');}
  return()=>api?.dispose();
 },[sceneAttempt]);
 useEffect(()=>{const query=matchMedia('(max-width:760px)');const change=()=>setPortrait(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
 useEffect(()=>{try{localStorage.setItem('btc-theme',theme);}catch{}controller.current?.setTheme(theme);document.documentElement.style.colorScheme=theme==='day'?'light':'dark';},[theme]);
 function select(id,mode='push'){
  const chapter=chapterById(id);setMenu(false);
  const next={id:chapter.id,serial:requestRef.current.serial+1,mode};requestRef.current=next;setNavigationRequest(next);
  if(!simple&&stage!=='fallback'&&stage!=='reader'&&stage!=='switching'){const expanded=matchMedia('(max-width:760px)').matches;setFullView(expanded);controller.current?.choose(chapterById('home'),{openHome:true,fullView:expanded});}
 }
 function navigationCommitted(request){
  const chapter=chapterById(request.id);if(activeRef.current.id!==chapter.id)setReading(0);
  activeRef.current=chapter;setActive(chapter);controller.current?.draw(chapter);
  if(!['pop','initial','preview'].includes(request.mode)&&location.hash!==`#/${chapter.id}`)history[request.mode==='replace'?'replaceState':'pushState'](null,'',`#/${chapter.id}`);
 }
 useHashNavigation(select,requestRef);
 function openMonitor(){const expanded=matchMedia('(max-width:760px)').matches;setFullView(expanded);setMenu(false);controller.current?.choose(activeRef.current,{openHome:true,fullView:expanded});}
 function back(){select('home');}
 function returnToRoom(){setFullView(false);controller.current?.back();}
 function scrollIntro(){controller.current?.scroll(.12);}
 function replay(){select('home','replace');setSimple(false);controller.current?.replay();}
 function openReadingMode(){pending3D.current=false;initialPending.current=false;setMenu(false);setFullView(false);controller.current?.suspend();setSimple(true);}
 function retryExperience(){pending3D.current=false;setMenu(false);retryRequested.current=true;initialPending.current=false;setError('');setProgress(0);setStage('loading');setSimple(true);setSceneAttempt(value=>value+1);}
 function open3DView(){setMenu(false);if(error){retryExperience();return;}if(host.current?.querySelector('canvas')?.dataset.ready!=='true'){pending3D.current=true;return;}const expanded=matchMedia('(max-width:760px)').matches;setSimple(false);setFullView(expanded);controller.current?.draw(activeRef.current);controller.current?.choose(activeRef.current,{openHome:true,fullView:expanded});}
 function changeFullView(next){
  if(stage==='room'||stage==='switching')controller.current?.choose(activeRef.current,{openHome:true,fullView:next});
  else controller.current?.fullView(next);
  setFullView(next);
 }
 function toggleFullView(){changeFullView(!fullView);}
 useEffect(()=>{const escape=e=>{if(e.key!=='Escape')return;if(menu){setMenu(false);app.current?.querySelector('.menu-button')?.focus();}else if(fullView)changeFullView(false);};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[fullView,menu]);
 const visibleReader=readerShown||fallback;
 const displayedChapter=active;
 const journeyIndex=journeys.findIndex(chapter=>chapter.id===displayedChapter.id);
 const progressStep=journeyIndex>=0?journeyIndex+1:displayedChapter.id==='home'?0:displayedChapter.id==='reflection'?journeys.length-1:journeys.length;
 const progressPercent=progressStep/journeys.length*100;
 useLayoutEffect(()=>{
  screenElement.classList.toggle('monitor-fallback',fallback);
  const overlay=portrait&&fullView&&!fallback;
  if(!fallback)controller.current?.setOverlay(overlay);
  if(fallback)app.current?.appendChild(screenElement);
 },[fallback,fullView,portrait,screenElement,sceneAttempt]);
 const intro=stage==='welcome'||stage==='city'||stage==='transition'||stage==='loading';
 const welcome=stage==='welcome'||stage==='loading';
 const busy=stage==='loading'||stage==='switching'||stage==='transition'||stage==='returning';
 return <main ref={app} data-theme={theme} className={`app ${editorial?'editorial-mode':''} ${visibleReader?'reader-open':''} ${intro?'intro-open':''} ${fallback?'reading-mode':''} ${stage==='room'?'room-landing':''} ${fullView&&!fallback&&!editorial?'monitor-fullscreen':''}`}>
  <div className="world" ref={host}/><div className="scene-shade"/>
  {intro&&!fallback&&<button className="theme-toggle intro-theme" onClick={()=>setTheme(theme==='day'?'night':'day')} aria-label={theme==='day'?'Switch to night mode':'Switch to day mode'}><Icon name={theme==='day'?'moon':'sun'}/>{theme==='day'?'Night':'Day'}</button>}
  {(!intro||fallback||editorial)&&<SiteHeader active={active} intro={intro} fallback={fallback} editorial={editorial} fullView={fullView} menu={menu} onHome={back} onSelect={select} theme={theme} onThemeToggle={()=>setTheme(theme==='day'?'night':'day')} onMenuToggle={()=>setMenu(v=>!v)} onReadingMode={fallback?open3DView:openReadingMode}/>}
  {welcome&&!fallback&&<WelcomePage stage={stage} progress={progress} onStart={()=>controller.current?.start()}/>}
  {stage==='city'&&!fallback&&<div className="flight-overlay"><div><a className="eyebrow journey-admin-link" href="/admin/login" aria-label="Administrator login" title="Administrator login"><span className="live-dot"/> THE JOURNEY BEGINS</a><p>Scroll to step inside.</p></div><button className="primary scroll-prompt" onClick={scrollIntro} title="Scroll down or pinch out to enter. Move or drag to look around.">Please scroll <Icon name="scroll"/></button></div>}
  {!intro&&!visibleReader&&<div className="room-label sr-only"><span className="eyebrow"><span className="live-dot"/> LIVE FROM MY DESK</span><h1>My digital journey<span>.</span></h1><p>Choose a chapter to begin.</p>{stage==='room'&&<button className="text-button" onClick={replay}><Icon name="replay"/> Replay intro</button>}{stage==='switching'&&<p className="status">Opening {active.label}…</p>}</div>}
  {stage==='room'&&!fallback&&<button className="monitor-open" onClick={openMonitor}>Open monitor</button>}
  {createPortal(<article ref={reader} inert={(intro&&!fallback)||editorial} aria-hidden={(intro&&!fallback)||editorial} className={`reader archive-reader ${displayedChapter.id==='home'?'home-reader':''} ${fallback?'reader-full':''} ${fullView?'reader-expanded':''}`} aria-label={displayedChapter.title}>
    <ReaderToolbar fallback={fallback} stage={stage} busy={busy} fullView={fullView} onBack={fallback?back:returnToRoom} onToggleFullView={toggleFullView}/>
    <div className="reading-progress"><span style={{width:`${reading}%`}}/></div>
    <div className="article-body navigation-body">
      {archiveMounted&&<FolderNavigation blocked={menu} initialId={chapterById(initialId).id} request={navigationRequest} onCommit={navigationCommitted} onReading={setReading} onNavigate={select} onPresentation={setEditorial} onRecovery={openReadingMode} portalHost={app}/>}
    </div>
  </article>,screenElement)}
  {fallback&&(error||retryRequested.current||pending3D.current)&&<div className="recovery-note" role="status">{error?<><span>3D preview is unavailable. You can still read every chapter.</span><button onClick={retryExperience}>Retry 3D</button></>:<span>Preparing 3D again · {progress}%</span>}</div>}
  {(!intro||fallback)&&<JourneyProgress displayedChapter={displayedChapter} progressStep={progressStep} progressPercent={progressPercent} total={journeys.length} fullView={fullView} fallback={fallback}/>}

 </main>;
}

