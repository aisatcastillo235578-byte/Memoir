import fs from 'node:fs';
const file='src/main.jsx';let s=fs.readFileSync(file,'utf8');
s=s.replace("import './style.css';","import '@fontsource/italianno/400.css';\nimport '@fontsource/inria-serif/700.css';\nimport './style.css';");
s=s.replace("[menu,setMenu]=useState(false)","[menu,setMenu]=useState(false),[viewTools,setViewTools]=useState(false)");
s=s.replace("${fallback?'reading-mode':''}`}","${fallback?'reading-mode':''} ${stage==='room'?'room-landing':''}`}");
s=s.replace('<span>Beyond<span className="brand-accent"> the Code.</span><small>PERSONAL JOURNEY</small></span>','<span className="journey-brand">My College <span className="brand-accent">Journey</span></span>');
const a=s.indexOf('  {welcome&&!fallback&&');const b=s.indexOf("  {stage==='city'",a);
if(a<0||b<0)throw Error('Welcome block not found');
s=s.slice(0,a)+`  {welcome&&!fallback&&<div className="welcome-screen figma-welcome"><div className="welcome-glass"><h1 className="figma-welcome-title"><span>Welcome to</span><em>My College Journey.</em></h1><button className="get-started" disabled={stage==='loading'} onClick={()=>controller.current?.start()}>Get Started</button>{stage==='loading'?<div className="welcome-loading"><div className="load-track"><span style={{width:\x60\x24{progress}%\x60}}/></div><span>Preparing the experience · {progress}%</span></div>:<span className="welcome-ready"><span className="live-dot"/> READY TO EXPLORE</span>}</div></div>}\n`+s.slice(b);
s=s.replace('<div className="nav-tools">','<div className="nav-tools">{stage===\'room\'&&!fallback&&<button className="icon-button camera-toggle" aria-label="Camera controls" aria-expanded={viewTools} onClick={()=>setViewTools(v=>!v)}>↻</button>}');
s=s.replace("{stage==='room'&&!fallback&&<aside", "{stage==='room'&&!fallback&&viewTools&&<aside");
// Keep a nonvisual status for assistive tech and avoid the deleted landing panels.
s=s.replace('className="room-label"','className="room-label sr-only"');
fs.writeFileSync(file,s);
