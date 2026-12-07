// Opt-in, bounded device report. Never collect forms, account/session data,
// local storage, network payloads, or full URLs (which may contain tokens).
export const NAVIGATION_REVISION='monitor-chapter-layer-20261206-1';

export function inspectChapter(page,viewport){
  const heading=page.querySelector('h1'),description=page.querySelector('.editorial-intro,.profile-intro');
  function inspect(node){
    if(!node)return null;
    const rect=node.getBoundingClientRect(),bounds=viewport.getBoundingClientRect();
    const x=Math.max(rect.left,bounds.left,0)+Math.min(rect.width,bounds.width)/2;
    const y=Math.max(rect.top,bounds.top,0)+Math.min(rect.height,bounds.height)/2;
    const hit=document.elementFromPoint(x,y),ancestors=[];
    let visible=rect.width>0&&rect.height>0;
    for(let el=node;el;el=el.parentElement){
      const s=getComputedStyle(el);
      if(el.hidden||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)visible=false;
      if(el===page||el===viewport||el===page.parentElement?.parentElement)ancestors.push({class:el.className,hidden:el.hidden,inert:el.inert,display:s.display,opacity:s.opacity,visibility:s.visibility,zIndex:s.zIndex,transform:s.transform,clip:s.clipPath});
    }
    return {text:node.textContent,visible,inViewport:x>=bounds.left&&x<bounds.right&&y>=bounds.top&&y<Math.min(bounds.bottom,innerHeight),uncovered:!!hit&&(node===hit||node.contains(hit)),hit:hit?.className||hit?.tagName||null,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},ancestors};
  }
  return {chapter:page.dataset.chapterId,heading:inspect(heading),description:inspect(description),morphHidden:viewport.querySelector('.folder-page-morph')?.hidden};
}

export function navigationDiagnostics(root,page,viewport){
  root.dataset.navigationRevision=NAVIGATION_REVISION;
  const enabled=new URLSearchParams(location.search).get('memoirDebug')==='1';
  const events=[];let panel,output,lastFailure;
  function snapshot(){return {revision:NAVIGATION_REVISION,origin:location.origin,route:location.hash.split('?')[0],visibility:document.visibilityState,viewport:{width:innerWidth,height:innerHeight,visualHeight:visualViewport?.height},state:root.dataset.navigationState,...inspectChapter(page,viewport),surfaces:[...document.querySelectorAll('.monitor-surface,.persistent-archive,.archive-stage,.world>canvas')].map(el=>{const s=getComputedStyle(el);return {class:el.className,display:s.display,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,context:el.dataset.contextState,renderState:el.dataset.renderState};})};}
  function record(type,detail={}){
    if(!enabled)return;
    if(type==='deadline'||type==='recovery')lastFailure={at:Math.round(performance.now()),type,...detail};
    events.push({at:Math.round(performance.now()),type,...detail});if(events.length>100)events.shift();
    if(output&&panel.open)output.textContent=JSON.stringify({current:snapshot(),lastFailure,events},null,2);
  }
  function deviceEvent(event){record(event.type,{surface:event.target?.className||'',error:event.type==='error'?String(event.message).slice(0,180):undefined});}
  const types=['visibilitychange','webglcontextlost','webglcontextrestored','popstate','hashchange','error'];
  if(enabled){
    panel=document.createElement('details');panel.dataset.memoirDiagnostics='';
    Object.assign(panel.style,{position:'fixed',bottom:'max(8px, env(safe-area-inset-bottom))',left:'8px',zIndex:'1000',maxWidth:'calc(100vw - 16px)',background:'#FCF6E7',color:'#1F2E5C',border:'1px solid #1F2E5C',borderRadius:'8px',padding:'8px',font:'12px/1.5 sans-serif'});
    const label=document.createElement('summary');label.textContent='Diagnostics';label.style.minHeight='28px';panel.append(label);
    output=document.createElement('pre');Object.assign(output.style,{maxHeight:'45vh',maxWidth:'min(600px, 85vw)',overflow:'auto',whiteSpace:'pre-wrap',userSelect:'text'});
    const refresh=document.createElement('button');refresh.textContent='Refresh report';refresh.onclick=()=>record('manual-snapshot');
    const download=document.createElement('button');download.textContent='Download report';download.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({current:snapshot(),lastFailure,events},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='memoir-navigation.json';a.click();URL.revokeObjectURL(url);};
    for(const button of [refresh,download]){button.style.minHeight='44px';panel.append(button);}panel.append(output);panel.addEventListener('toggle',()=>record('panel-toggle'));document.body.append(panel);
    for(const type of types)window.addEventListener(type,deviceEvent,true);
    record('installed');
  }
  return {record,snapshot,dispose(){panel?.remove();for(const type of types)window.removeEventListener(type,deviceEvent,true);}};
}
