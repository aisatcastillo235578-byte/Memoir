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

const initialId=location.hash.replace(/^#\/?/,'')||'home';
const readTheme=()=>{try{return localStorage.getItem('btc-theme')==='day'?'day':'night';}catch{return 'night';}};


export default function App(){
 const host=useRef(null),controller=useRef(null),activeRef=useRef(chapterById(initialId)),initialPending=useRef(initialId!=='home');
 const [active,setActive]=useState(activeRef.current),[stage,setStage]=useState('loading'),[progress,setProgress]=useState(0),[error,setError]=useState(''),[theme,setTheme]=useState(readTheme),[reading,setReading]=useState(0),[simple,setSimple]=useState(initialId!=='home'),[menu,setMenu]=useState(false),[fullView,setFullView]=useState(false);
 const reader=useRef(null),app=useRef(null);
 const [editorial,setEditorial]=useState(initialId!=='home');
 const [navigationRequest,setNavigationRequest]=useState({id:activeRef.current.id,serial:0,mode:'initial'});
 const requestRef=useRef(navigationRequest);
 const [screenElement]=useState(()=>{const element=document.createElement('div');element.className='monitor-surface';return element;});
 const [readerShown,setReaderShown]=useState(false);
 const fallback=stage==='fallback'||simple;
 useEffect(()=>{
  let api;try{api=createExperience(host.current,{initialChapter:activeRef.current,initialTheme:theme,screenElement,progress:setProgress,stage:next=>{setStage(next);if(next==='room'&&initialPending.current){initialPending.current=false;api?.choose(activeRef.current);}},rect:()=>{},reader:setReaderShown,error:e=>{setError(e);setStage('fallback');},ready:()=>{},monitorClick:openMonitor});controller.current=api;}catch(e){setError(e.message);setStage('fallback');}
  return()=>api?.dispose();
 },[]);
 useEffect(()=>{try{localStorage.setItem('btc-theme',theme);}catch{}controller.current?.setTheme(theme);document.documentElement.style.colorScheme=theme==='day'?'light':'dark';},[theme]);
 function select(id,mode='push'){
  const chapter=chapterById(id);setMenu(false);
  const next={id:chapter.id,serial:requestRef.current.serial+1,mode};requestRef.current=next;setNavigationRequest(next);
  if(!simple&&stage!=='fallback'&&stage!=='reader'&&stage!=='switching')controller.current?.choose(chapterById('home'),{openHome:true});
 }
 function navigationCommitted(request){
  const chapter=chapterById(request.id);if(activeRef.current.id!==chapter.id)setReading(0);
  activeRef.current=chapter;setActive(chapter);controller.current?.draw(chapter);
  if(!['pop','initial','preview'].includes(request.mode)&&location.hash!==`#/${chapter.id}`)history[request.mode==='replace'?'replaceState':'pushState'](null,'',`#/${chapter.id}`);
 }
 useHashNavigation(select,requestRef);
 function openMonitor(){setFullView(false);setMenu(false);controller.current?.choose(activeRef.current,{openHome:true});}
 function back(){select('home');}
 function returnToRoom(){setFullView(false);controller.current?.back();}
 function scrollIntro(){controller.current?.scroll(.12);}
 function replay(){select('home','replace');setSimple(false);controller.current?.replay();}
 function openReadingMode(){setFullView(false);controller.current?.suspend();setSimple(true);}
 function changeFullView(next){
  if(stage==='room'||stage==='switching')controller.current?.choose(activeRef.current,{openHome:true,fullView:next});
  else controller.current?.fullView(next);
  setFullView(next);
 }
 function toggleFullView(){changeFullView(!fullView);}
 useEffect(()=>{const escape=e=>{if(e.key==='Escape'&&fullView)changeFullView(false);};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[fullView]);
 const visibleReader=readerShown||fallback;
 const displayedChapter=active;
 const journeyIndex=journeys.findIndex(chapter=>chapter.id===displayedChapter.id);
 const progressStep=journeyIndex>=0?journeyIndex+1:displayedChapter.id==='home'?0:displayedChapter.id==='reflection'?journeys.length-1:journeys.length;
 const progressPercent=progressStep/journeys.length*100;
 useLayoutEffect(()=>{
  screenElement.classList.toggle('monitor-fallback',fallback);
  if(fallback)app.current?.appendChild(screenElement);
 },[fallback,screenElement]);
 const intro=stage==='welcome'||stage==='city'||stage==='transition'||stage==='loading';
 const welcome=stage==='welcome'||stage==='loading';
 const busy=stage==='loading'||stage==='switching'||stage==='transition'||stage==='returning';
 return <main ref={app} data-theme={theme} className={`app ${editorial?'editorial-mode':''} ${visibleReader?'reader-open':''} ${intro?'intro-open':''} ${fallback?'reading-mode':''} ${stage==='room'?'room-landing':''} ${fullView&&!fallback&&!editorial?'monitor-fullscreen':''}`}>
  <div className="world" ref={host}/><div className="scene-shade"/>
  {intro&&!fallback&&<button className="theme-toggle intro-theme" onClick={()=>setTheme(theme==='day'?'night':'day')} aria-label={theme==='day'?'Switch to night mode':'Switch to day mode'}><Icon name={theme==='day'?'moon':'sun'}/>{theme==='day'?'Night':'Day'}</button>}
  {(!intro||fallback||editorial)&&<SiteHeader active={active} intro={intro} fallback={fallback} editorial={editorial} fullView={fullView} menu={menu} onHome={back} onSelect={select} theme={theme} onThemeToggle={()=>setTheme(theme==='day'?'night':'day')} onMenuToggle={()=>setMenu(v=>!v)} onReadingMode={fallback?()=>{if(!error){setSimple(false);controller.current?.draw(active);controller.current?.choose(active,{openHome:true});}}:openReadingMode}/>}
  {welcome&&!fallback&&<WelcomePage stage={stage} progress={progress} onStart={()=>controller.current?.start()}/>}
  {stage==='city'&&!fallback&&<div className="flight-overlay"><div><span className="eyebrow"><span className="live-dot"/> THE JOURNEY BEGINS</span><p>Scroll to step inside.</p></div><button className="primary scroll-prompt" onClick={scrollIntro} title="Scroll down or pinch out to enter. Move or drag to look around.">Please scroll <Icon name="scroll"/></button></div>}
  {!intro&&!visibleReader&&<div className="room-label sr-only"><span className="eyebrow"><span className="live-dot"/> LIVE FROM MY DESK</span><h1>My digital journey<span>.</span></h1><p>Choose a chapter to begin.</p>{stage==='room'&&<button className="text-button" onClick={replay}><Icon name="replay"/> Replay intro</button>}{stage==='switching'&&<p className="status">Opening {active.label}…</p>}</div>}
  {stage==='room'&&!fallback&&<button className="monitor-open" onClick={openMonitor}>Open monitor</button>}
  {createPortal(<article ref={reader} inert={(intro&&!fallback)||editorial} aria-hidden={(intro&&!fallback)||editorial} className={`reader archive-reader ${displayedChapter.id==='home'?'home-reader':''} ${fallback?'reader-full':''} ${fullView?'reader-expanded':''}`} aria-label={displayedChapter.title}>
    <ReaderToolbar fallback={fallback} stage={stage} busy={busy} fullView={fullView} onBack={fallback?back:returnToRoom} onToggleFullView={toggleFullView}/>
    <div className="reading-progress"><span style={{width:`${reading}%`}}/></div>
    <div className="article-body navigation-body">
      <FolderNavigation initialId={chapterById(initialId).id} request={navigationRequest} onCommit={navigationCommitted} onReading={setReading} onNavigate={select} onPresentation={setEditorial} portalHost={app}/>
    </div>
  </article>,screenElement)}
  {fallback&&error&&<div className="fallback-note">3D preview is unavailable on this device. All chapters remain available.</div>}
  {(!intro||fallback)&&<JourneyProgress displayedChapter={displayedChapter} progressStep={progressStep} progressPercent={progressPercent} total={journeys.length} fullView={fullView} fallback={fallback}/>}

 </main>;
}

