import React from 'react';

export default function WelcomePage({stage,progress,onStart}){
 return <div className="welcome-screen figma-welcome"><div className="welcome-glass"><h1 className="figma-welcome-title"><span>Welcome to</span><em>My College Journey.</em></h1><button className="get-started" disabled={stage==='loading'} onClick={onStart}>Get Started</button>{stage==='loading'?<div className="welcome-loading"><div className="load-track"><span style={{width:`${progress}%`}}/></div><span>Preparing the experience · {progress}%</span></div>:<span className="welcome-ready"><span className="live-dot"/> READY TO EXPLORE</span>}</div></div>;
}
