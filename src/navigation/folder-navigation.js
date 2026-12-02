import gsap from 'gsap';
import {folderIndexForRoute} from '../data/folders.js';
import {quadTransform} from '../utils/quad-transform.js';

export function createFolderNavigation({scene,root,viewport=root,projectPaper=()=>scene.paperQuad(),page,surface,initialId='home',renderPage,commit,onPhase=()=>{},onPresentation=()=>{},onReveal=()=>{}}){
  let disposed=false,running=false,visible=initialId,intent={id:initialId,preview:null,serial:0,mode:'initial'},handled=0,tween=null,cancelTween=null;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function phase(state){if(disposed)return;root.dataset.navigationState=state;root.dataset.destination=intent.id;const busy=!['IDLE','FOLDER_PREVIEW','PAGE_ACTIVE'].includes(state);root.setAttribute('aria-busy',String(busy));onPhase(state);root.dispatchEvent(new CustomEvent('archive-navigation',{bubbles:true,detail:{state,destination:intent.id}}));}
  function animate(target,properties,time){
    if(disposed)return Promise.resolve(false);
    return new Promise(resolve=>{cancelTween=()=>resolve(false);tween=gsap.to(target,{...properties,duration:motion.matches?0:time,ease:'power2.inOut',onComplete(){tween=null;cancelTween=null;resolve(!disposed);}});});
  }
  function paint(){return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(!disposed))));}
  function rectQuad(){return [{x:0,y:0},{x:viewport.clientWidth,y:0},{x:viewport.clientWidth,y:viewport.clientHeight},{x:0,y:viewport.clientHeight}];}
  async function morph(entering){
    onPresentation(true);
    const value={progress:entering?0:1};surface.hidden=false;surface.style.opacity='1';
    const update=()=>{
      const source=projectPaper()||rectQuad(),target=rectQuad(),p=value.progress;
      surface.style.transform=quadTransform(source.map((point,i)=>({x:point.x+(target[i].x-point.x)*p,y:point.y+(target[i].y-point.y)*p})),Math.max(1,viewport.clientWidth),Math.max(1,viewport.clientHeight));
      surface.style.backgroundColor=gsap.utils.interpolate('#FCF6E7',getComputedStyle(page).backgroundColor,p);
      onReveal(p);
    };
    update();scene.suppressPaper(true);page.hidden=true;
    const result=await animate(value,{progress:entering?1:0,onUpdate:update},.64);
    if(disposed)return false;
    if(entering){page.hidden=false;page.style.opacity='0';}
    else scene.suppressPaper(false);
    surface.hidden=true;return result;
  }
  async function returnFolder(){
    if(visible!=='home'){
      phase('MORPHING_TO_FOLDER');page.inert=true;
      if(!await animate(page,{opacity:0},.16))return false;
      if(scene.getState().current>=0){if(!await morph(false))return false;}
      else {page.hidden=true;onReveal(0);}
      visible='home';renderPage('home');
    }
    const state=scene.getState();
    if(state.current>=0){
      if(state.zoomed){phase('ZOOMING_OUT');scene.zoom(false);if(!await scene.whenSettled()||disposed)return false;}
      phase('CLOSING');scene.close();if(!await scene.whenSettled()||disposed)return false;
    }
    onPresentation(false);return true;
  }
  async function pump(){
    if(running||disposed)return;running=true;
    try{
      // A refreshed destination may mount before its monitor surface has a
      // measurable size. Restore that folder before accepting a return request.
      if(!await scene.whenSettled()||disposed)return;
      while(!disposed&&handled!==intent.serial){
        const request={...intent},index=folderIndexForRoute(request.id);
        if(visible===request.id&&visible!=='home'){
          // A repeated tab click can arrive while the paper is expanding. Finish
          // revealing that same page before treating the request as committed.
          if(page.inert){page.hidden=false;if(!await animate(page,{opacity:1},.27))break;if(request.serial!==intent.serial)continue;page.inert=false;}
          handled=request.serial;commit(request);phase('PAGE_ACTIVE');continue;
        }
        if(visible!=='home'||(scene.getState().current>=0&&scene.getState().current!==(request.preview??index))){if(!await returnFolder())break;}
        if(disposed)break;
        if(request.serial!==intent.serial)continue;
        if(request.id==='home'){
          if(request.preview===null){if(!await returnFolder())break;phase('IDLE');}
          else {phase('CRANE_TRAVEL');scene.select(request.preview);if(!await scene.whenSettled()||disposed)break;if(request.serial!==intent.serial)continue;phase('FOLDER_PREVIEW');}
          handled=request.serial;commit(request);continue;
        }
        if(index>=0){
          if(scene.getState().current!==index||scene.getState().phase!=='open'){
            phase('CRANE_TRAVEL');scene.select(index);if(!await scene.whenSettled()||disposed)break;
          }
          if(request.serial!==intent.serial)continue;
          phase('ZOOMING_IN');scene.zoom(true);if(!await scene.whenSettled()||disposed)break;
          if(request.serial!==intent.serial)continue;
        }
        renderPage(request.id);page.scrollTop=0;page.inert=true;page.style.opacity='0';
        if(!await paint())break;
        phase('MORPHING_TO_PAGE');
        if(index>=0){if(!await morph(true))break;}else {page.hidden=false;onPresentation(true);onReveal(1);}
        visible=request.id;
        if(request.serial!==intent.serial)continue;
        page.style.opacity='1';
        const entrance=page.querySelectorAll('[data-page-enter]');
        gsap.set(entrance,{opacity:0,y:14});
        if(!await animate(entrance,{opacity:1,y:0,stagger:{amount:motion.matches?0:.08}},.19))break;
        if(disposed)break;
        if(request.serial!==intent.serial)continue;
        page.inert=false;handled=request.serial;commit(request);phase('PAGE_ACTIVE');
        page.querySelector('h1')?.focus({preventScroll:true});
      }
    }finally{running=false;}
  }
  function request(next){if(disposed)return;intent={preview:null,mode:'push',...next,serial:intent.serial+1};pump();}
  function step(state){if(running)phase(state);}
  function changed(event){if(event.matches)tween?.progress(1);}
  motion.addEventListener('change',changed);
  scene.restore(folderIndexForRoute(initialId));
  scene.suppressPaper(initialId!=='home');page.hidden=initialId==='home';page.inert=initialId==='home';page.style.opacity='1';
  onPresentation(initialId!=='home');onReveal(initialId==='home'?0:1);
  phase(initialId==='home'?'IDLE':'PAGE_ACTIVE');
  return {request,step,preview(index){request({id:'home',preview:index,mode:'preview'});},home(){request({id:'home'});},zoomOutPreview(){if(!running)scene.zoom(false);},dispose(){disposed=true;tween?.kill();cancelTween?.();motion.removeEventListener('change',changed);}};
}
