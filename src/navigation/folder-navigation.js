import gsap,{wallClockTo} from '../utils/animation-clock.js';
import {folderIndexForRoute} from '../data/folders.js';
import {quadTransform} from '../utils/quad-transform.js';
import {inspectChapter,navigationDiagnostics} from './navigation-diagnostics.js';

export function createFolderNavigation({scene,root,viewport=root,projectPaper=()=>scene.paperQuad(),page,surface,initialId='home',renderPage,commit,onPhase=()=>{},onPresentation=()=>{},onReveal=()=>{},onRecovery=()=>{}}){
  let disposed=false,running=false,visible=initialId,intent={id:initialId,preview:null,serial:0,mode:'initial'},handled=0,tween=null,cancelTween=null;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const readyWaiters=new Set();
  const diagnostics=navigationDiagnostics(root,page,viewport),deadlines=new Set();
  // Failure budget, never a readiness delay: normal steps resolve from their
  // callbacks. Check for lost progress every 8 foreground seconds. Software
  // renderers can advance slowly, so changing poses/phase keep their animation.
  function guard(promise,step){
    let timer,rejectDeadline,previous;
    const deadline=new Promise((_,reject)=>{rejectDeadline=reject;});
    const progress=()=>JSON.stringify([root.dataset.navigationState,scene.getState(),tween?.totalTime(),root.querySelector('.folder-paper')?.style.transform,root.querySelector('.folder-paper')?.dataset.opening,surface.dataset.progress,page.dataset.chapterId,viewport.clientWidth,viewport.clientHeight]);
    function check(){const next=progress();if(next!==previous){previous=next;diagnostics.record('step-progress',{step});timer=setTimeout(check,8000);return;}const error=new Error(`Navigation stalled: ${step}`);error.name='NavigationDeadline';diagnostics.record('deadline',{step,snapshot:diagnostics.snapshot()});rejectDeadline(error);}
    function arm(){clearTimeout(timer);previous=progress();if(!document.hidden)timer=setTimeout(check,8000);}
    function cancel(){clearTimeout(timer);document.removeEventListener('visibilitychange',arm);deadlines.delete(cancel);}
    deadlines.add(cancel);document.addEventListener('visibilitychange',arm);arm();
    return Promise.race([promise,deadline]).finally(cancel);
  }
  function pageReady(id){
    return new Promise(resolve=>{
      const observer=new MutationObserver(check),size=new ResizeObserver(check);
      function finish(value){observer.disconnect();size.disconnect();readyWaiters.delete(cancel);resolve(value);}
      function cancel(){finish(false);}
      function check(){
        if(disposed){finish(false);return;}
        const heading=page.querySelector('h1');
        if(page.dataset.chapterId!==id||!heading)return;
        // Reverse owns hidden imperatively. React may retain the same false
        // prop across a fast/coalesced route update and never remove that
        // attribute. Lay out the correct mounted ink before measuring it;
        // opacity/inert still keep it concealed until the shared-paper handoff.
        page.hidden=false;
        if(heading.getBoundingClientRect().width>0&&heading.getBoundingClientRect().height>0&&viewport.clientWidth>0&&viewport.clientHeight>0)finish(true);
      }
      readyWaiters.add(cancel);observer.observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:['data-chapter-id']});size.observe(viewport);check();
    });
  }
  function phase(state){if(disposed)return;root.dataset.navigationState=state;root.dataset.destination=intent.id;const busy=!['IDLE','FOLDER_PREVIEW','PAGE_ACTIVE'].includes(state);root.setAttribute('aria-busy',String(busy));onPhase(state);diagnostics.record('phase',{state,destination:intent.id,snapshot:diagnostics.snapshot()});root.dispatchEvent(new CustomEvent('archive-navigation',{bubbles:true,detail:{state,destination:intent.id}}));}
  function animate(target,properties,time){
    if(disposed)return Promise.resolve(false);
    return new Promise(resolve=>{cancelTween=()=>resolve(false);tween=wallClockTo(target,{...properties,duration:motion.matches?0:time,ease:'power2.inOut',onComplete(){tween=null;cancelTween=null;resolve(!disposed);}});});
  }
  function paint(){return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(!disposed))));}
  function rectQuad(){return [{x:0,y:0},{x:viewport.clientWidth,y:0},{x:viewport.clientWidth,y:viewport.clientHeight},{x:0,y:viewport.clientHeight}];}
  async function revealArchive(){
    // Retain the readable page until the restored archive has submitted a frame.
    scene.suppressPaper(false);onReveal(0);onPresentation(false);
    if(!await (scene.whenPresented?.()||paint())||disposed)return false;
    page.hidden=true;page.style.opacity='0';page.style.clipPath='';
    visible='home';renderPage('home');return true;
  }
  async function morph(entering){
    if(motion.matches){
      // The complete destination is already mounted. Keep the previous ink
      // through preparation, then reveal the whole layout in one paint.
      page.hidden=false;page.style.opacity='1';page.style.transform='';page.style.clipPath='';
      onPresentation(true);onReveal(1);scene.suppressPaper(true);
      if(!await paint())return false;
      scene.holdPresentation?.(false);return true;
    }
    // Carry the already-rendered preview across the WebGL/DOM boundary. The
    // live destination shares its exact projective transform throughout; only
    // its ink is revealed through complementary masks, never double-exposed.
    const preview=root.querySelector('.mobile-folder-preview .folder-copy')||root.querySelector('.folder-copy'),copy=preview?.cloneNode(true);
    if(copy&&preview.closest('.mobile-folder-preview')){
      // The responsive card loses its parent selectors when moved to the FLIP
      // surface. Carry its actual typography instead of reverting to 9px ink.
      const originals=[preview,...preview.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
      originals.forEach((node,index)=>{const style=getComputedStyle(node);for(const property of ['font','color','letterSpacing','lineHeight','margin','padding','gap','minHeight','flexWrap','maxWidth'])clones[index].style.setProperty(property.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase()),style[property],'important');});
    }
    surface.replaceChildren();
    if(copy){copy.inert=true;copy.setAttribute('aria-hidden','true');surface.append(copy);}
    const paper=preview?.parentElement,sourceWidth=paper?.offsetWidth||292,sourceHeight=paper?.offsetHeight||180;
    const value={progress:entering?0:1};surface.hidden=false;surface.style.opacity='1';
    const background=getComputedStyle(page).backgroundColor;
    page.hidden=false;page.inert=true;page.style.transformOrigin='0 0';page.style.willChange='transform, opacity';
    surface.style.willChange='transform';
    let inkOwner;
    const update=()=>{
      const source=projectPaper()||rectQuad(),target=rectQuad(),p=value.progress;
      const width=Math.max(1,viewport.clientWidth),height=Math.max(1,viewport.clientHeight);
      const transform=quadTransform(source.map((point,i)=>({x:point.x+(target[i].x-point.x)*p,y:point.y+(target[i].y-point.y)*p})),width,height);
      const incoming=p>=.78;
      if(incoming!==inkOwner){inkOwner=incoming;diagnostics.record('ink-owner',{owner:incoming?'chapter':'preview',progress:p});}
      surface.style.transform=page.style.transform=transform;
      surface.style.backgroundColor=gsap.utils.interpolate('#FCF6E7',background,p);
      // Different compositions cannot be spliced through their glyphs. Keep
      // one complete ink owner; substitute the prepared layout on the same paper.
      if(copy){copy.style.width=`${sourceWidth}px`;copy.style.height=`${sourceHeight}px`;copy.style.transform=`scale(${width/sourceWidth},${height/sourceHeight})`;copy.style.opacity=incoming?'0':'1';copy.style.clipPath='';}
      page.style.opacity=incoming?'1':'0';page.style.clipPath='';
      surface.dataset.progress=String(p);
      onReveal(p);
    };
    update();scene.suppressPaper(true);
    const result=await animate(value,{progress:entering?1:0,onUpdate:update},.8);
    if(disposed)return false;
    if(!entering){scene.suppressPaper(false);if(!await (scene.whenPresented?.()||paint())||disposed)return false;}
    page.hidden=!entering;page.style.opacity=entering?'1':'0';page.style.transform='';page.style.clipPath='';page.style.willChange='';
    surface.hidden=true;surface.style.willChange='';surface.replaceChildren();return result;
  }
  async function returnFolder(nextIndex=-1){
    const atomic=motion.matches&&visible!=='home';
    if(atomic)scene.holdPresentation?.(true);
    if(visible!=='home'){
      phase('MORPHING_TO_FOLDER');page.inert=true;
      if(!atomic){
        if(scene.getState().current>=0){if(!await morph(false))return false;}
        else {page.hidden=true;onReveal(0);}
        visible='home';renderPage('home');
      }
    }
    const state=scene.getState();
    if(state.current>=0){
      if(state.zoomed)phase('ZOOMING_OUT');
      // Close and restore scale concurrently from the actual interpolated pose.
      phase('CLOSING');scene.close({park:nextIndex<0});if(!await guard(scene.whenSettled(),'return-folder')||disposed)return false;
    }
    if(atomic)return nextIndex<0?revealArchive():true;
    onPresentation(false);return true;
  }
  async function pump(){
    if(running||disposed)return;running=true;
    try{
      // A refreshed destination may mount before its monitor surface has a
      // measurable size. Restore that folder before accepting a return request.
      if(!await guard(scene.whenSettled(),'initial-folder')||disposed)return;
      while(!disposed&&handled!==intent.serial){
        const request={...intent},index=folderIndexForRoute(request.id);
        if(motion.matches&&request.id!=='home')scene.holdPresentation?.(true);
        if(visible===request.id&&visible!=='home'){
          // A repeated tab click can arrive while the paper is expanding. Finish
          // revealing that same page before treating the request as committed.
          if(page.inert){page.hidden=false;if(!await animate(page,{opacity:1},.27))break;if(request.serial!==intent.serial)continue;page.inert=false;}
          handled=request.serial;commit(request);phase('PAGE_ACTIVE');continue;
        }
        if(visible!=='home'||(scene.getState().current>=0&&scene.getState().current!==(request.preview??index))){if(!await guard(returnFolder(request.preview??index),'return-presentation'))break;}
        if(disposed)break;
        if(request.serial!==intent.serial)continue;
        if(request.id==='home'){
          if(request.preview===null){if(!await guard(returnFolder(),'return-home'))break;phase('IDLE');}
          else {phase('CRANE_TRAVEL');scene.select(request.preview);if(!await guard(scene.whenSettled(),'pickup')||disposed)break;if(request.serial!==intent.serial)continue;if(visible!=='home'&&!await guard(revealArchive(),'archive-frame'))break;phase('FOLDER_PREVIEW');}
          handled=request.serial;commit(request);continue;
        }
        if(index>=0){
          if(scene.getState().current!==index||scene.getState().phase!=='open'){
            phase('CRANE_TRAVEL');scene.select(index);if(!await guard(scene.whenSettled(),'pickup')||disposed)break;
          }
          if(request.serial!==intent.serial)continue;
          phase('ZOOMING_IN');scene.zoom(true);if(!await guard(scene.whenSettled(),'folder-zoom')||disposed)break;
          if(request.serial!==intent.serial)continue;
        }
        renderPage(request.id);page.scrollTop=0;page.inert=true;
        diagnostics.record('mount-request',{destination:request.id});
        if(!motion.matches||page.hidden)page.style.opacity='0';
        // Settle the editorial/header geometry before measuring the first quad.
        if(!motion.matches)onPresentation(true);
        if(!await guard(pageReady(request.id),'chapter-layout')||!await guard(paint(),'chapter-paint'))break;
        diagnostics.record('chapter-mounted',{snapshot:diagnostics.snapshot()});
        phase('MORPHING_TO_PAGE');
        if(index>=0){if(!await guard(morph(true),'paper-morph'))break;}else {page.hidden=false;onPresentation(true);onReveal(1);}
        visible=request.id;
        if(request.serial!==intent.serial)continue;
        page.style.opacity='1';
        if(disposed)break;
        if(request.serial!==intent.serial)continue;
        page.inert=false;
        if(!await guard(paint(),'chapter-visibility'))break;
        if(request.serial!==intent.serial)continue;
        const appearance=inspectChapter(page,viewport);
        diagnostics.record('chapter-visible',{appearance});
        if(!viewport.inert&&(!appearance.heading?.visible||(appearance.heading.inViewport&&!appearance.heading.uncovered)||(appearance.description&&(!appearance.description.visible||(appearance.description.inViewport&&!appearance.description.uncovered)))))throw new Error('Chapter content is mounted but covered or invisible');
        handled=request.serial;commit(request);phase('PAGE_ACTIVE');
        page.querySelector('h1')?.focus({preventScroll:true});
      }
    }catch(error){
      if(disposed)return;
      // A projection/renderer failure must not hide the already-mounted DOM.
      // Keep navigation usable through the existing reading presentation.
      root.dataset.transitionRecovery=error.name||'Error';
      root.dataset.transitionRecoveryReason=error.message;
      diagnostics.record('recovery',{reason:error.message,snapshot:diagnostics.snapshot()});
      tween?.kill();cancelTween?.();tween=null;cancelTween=null;
      readyWaiters.forEach(cancel=>cancel());
      surface.hidden=true;surface.replaceChildren();page.style.transform='';page.style.clipPath='';page.style.willChange='';
      if(intent.id!=='home'){
        scene.restore(folderIndexForRoute(intent.id));renderPage(intent.id);page.hidden=false;page.style.opacity='1';page.inert=false;
        onPresentation(true);onReveal(1);onRecovery();
        if(!await guard(pageReady(intent.id),'recovery-layout')||!await guard(paint(),'recovery-paint')||disposed)return;
        diagnostics.record('recovered-page',{snapshot:diagnostics.snapshot()});
        visible=intent.id;handled=intent.serial;commit(intent);phase('PAGE_ACTIVE');
      }else{scene.restore(-1);page.hidden=true;onPresentation(false);onReveal(0);visible='home';handled=intent.serial;commit(intent);phase('IDLE');}
    }finally{scene.holdPresentation?.(false);running=false;}
  }
  function request(next){if(disposed)return;intent={preview:null,mode:'push',...next,serial:intent.serial+1};diagnostics.record('request',{destination:intent.id,serial:intent.serial});pump();}
  function step(state){if(running)phase(state);}
  function changed(event){if(event.matches)tween?.progress(1);}
  motion.addEventListener('change',changed);
  scene.restore(folderIndexForRoute(initialId));
  scene.suppressPaper(initialId!=='home');page.hidden=initialId==='home';page.inert=initialId==='home';page.style.opacity='1';
  onPresentation(initialId!=='home');onReveal(initialId==='home'?0:1);
  phase(initialId==='home'?'IDLE':'PAGE_ACTIVE');
  return {request,step,preview(index){request({id:'home',preview:index,mode:'preview'});},home(){request({id:'home'});},zoomOutPreview(){if(!running)scene.zoom(false);},dispose(){disposed=true;deadlines.forEach(cancel=>cancel());diagnostics.dispose();readyWaiters.forEach(cancel=>cancel());tween?.kill();cancelTween?.();surface.replaceChildren();page.style.transform='';page.style.willChange='';surface.style.willChange='';motion.removeEventListener('change',changed);}};
}
