import React,{useEffect,useState} from 'react';

export default function WelcomePage({stage,progress,onStart}){
 const [fonts,setFonts]=useState('loading');
 useEffect(()=>{if(!document.fonts){setFonts('failed');return;}let active=true;Promise.all([document.fonts.load('400 96px Italianno','Welcome to'),document.fonts.load('700 48px "Inria Serif"','My College Journey.')]).then(results=>{if(active)setFonts(results.every(r=>r.length)?'ready':'failed');}).catch(()=>{if(active)setFonts('failed');});return()=>{active=false;};},[]);
 const loading=stage==='loading'||fonts==='loading';
 return <div className="welcome-screen figma-welcome" data-fonts={fonts}><div className="welcome-glass"><h1 className="figma-welcome-title" style={{visibility:fonts==='loading'?'hidden':'visible'}}><span>Welcome to</span><em>My College Journey.</em></h1><button className="get-started" disabled={loading} onClick={onStart}>Get Started</button>{loading?<div className="welcome-loading" role="status"><div className="load-track"><span style={{width:`${progress}%`}}/></div><span>Preparing the experience · {progress}%</span></div>:<span className="welcome-ready"><span className="live-dot"/> {fonts==='failed'?'Welcome fonts unavailable. You can still explore.':'READY TO EXPLORE'}</span>}</div></div>;
}
