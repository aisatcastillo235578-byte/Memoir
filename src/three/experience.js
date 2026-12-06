import * as THREE from 'three';
import {MODEL_URLS} from '../config/assets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from '../utils/animation-clock.js';
import {connectEntrance,entryPosition} from './entrance.js';
import {prepareStudentAnimations} from './student.js';
import {createSceneTheme} from './scene-theme.js';
import {isRenderVisible} from './render-visibility.js';
import {createMonitorSurface} from './monitor-surface.js';
import {drawMemoirMark} from '../assets/branding/memoir-mark.js';

const ROOM_POS = new THREE.Vector3(-0.20, 2.0, 2.5);
const ROOM_TARGET = new THREE.Vector3(0.25, 1.49, -0.92);
const SCREEN_FILL = 1;
const vec = (a) => new THREE.Vector3(...a);

// Canvas fallback for scene-only hosts. The React app supplies a live DOM page.
function makeScreen() {
  const c=document.createElement('canvas'); c.width=1440;c.height=800;
  const ctx=c.getContext('2d');
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8;
  function wrap(text,x,y,max,lineHeight){
    let line=''; for(const word of text.split(' ')){const next=line+word+' ';if(ctx.measureText(next).width>max&&line){ctx.fillText(line,x,y);y+=lineHeight;line=word+' ';}else line=next;}if(line)ctx.fillText(line,x,y);return y;
  }
  function draw(chapter){
    const g=ctx.createLinearGradient(0,0,1440,800);g.addColorStop(0,'#f7f2e7');g.addColorStop(1,'#e5ecf5');ctx.fillStyle=g;ctx.fillRect(0,0,1440,800);
    ctx.fillStyle='#18233e';drawMemoirMark(ctx,70,39,46);ctx.font='bold 31px Georgia, serif';ctx.fillText('MEMOIR',130,72);
    ctx.fillStyle='#a4afbd';ctx.fillRect(70,102,1300,2);
    ctx.fillStyle='#4162da';ctx.font='bold 25px sans-serif';ctx.fillText(`${chapter.number}  /  ${chapter.tag}`,72,178);
    ctx.fillStyle='#121c36';ctx.font='bold 82px sans-serif';const y=wrap(chapter.title,68,280,1120,90);
    ctx.fillStyle='#44536c';ctx.font='34px sans-serif';wrap(chapter.summary,72,y+85,1140,49);
    ctx.fillStyle='#244bc5';ctx.beginPath();ctx.roundRect(70,630,345,78,39);ctx.fill();ctx.fillStyle='white';ctx.font='bold 28px sans-serif';ctx.fillText(chapter.id==='home'?'Choose a chapter  →':'Read the story  →',99,680);
    ctx.fillStyle='#7c889d';ctx.font='23px sans-serif';ctx.fillText('A COMPUTER SCIENCE JOURNEY',70,761);ctx.fillText('●  ONLINE',1210,761);
    texture.needsUpdate=true;
  }
  return {texture,draw};
}

function illuminate(scene,room){
  scene.add(new THREE.HemisphereLight(room?0xe1e7ff:0xa7b8ff,0x57483d,room?2.0:1.1));
  const key=new THREE.DirectionalLight(room?0xffd3a0:0xffb887,room?2.0:1.1);key.position.set(2,5,4);scene.add(key);
  const rim=new THREE.DirectionalLight(0x728dff,room?1.3:1.25);rim.position.set(-5,5,-3);scene.add(rim);
  if(room){const lamp=new THREE.PointLight(0xffa85f,7,3.2,2);lamp.position.set(1.99,1.68,-1.23);scene.add(lamp);const screen=new THREE.PointLight(0xadc6ff,1.1,2.8);screen.position.set(.55,1.7,-1.0);scene.add(screen);}
}

export function createExperience(host,callbacks){
  const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced=motionQuery.matches;
  let suspended=false;
  let disposed=false, frame=0, ready=false, preparing=true, stage='loading', generation=0, timeline=null, cameraDestination=null, readerOpen=false, lastRect='', monitorHovered=false;
  let city,room,entrance,cityCamera,cityMixer,cityActions=[],cameraAction,roomMixer,typing,mouse,screenPlane,screenBox,screenData,rightWall;
  let monitorSurface;
  let sceneTheme,themeMode=callbacks.initialTheme==='day'?'day':'night';
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  host.appendChild(renderer.domElement);renderer.domElement.style.touchAction='pinch-zoom';
  renderer.domElement.dataset.ready='false';
  renderer.domElement.setAttribute('aria-hidden','true');
  function contextLost(event){event.preventDefault();if(disposed)return;setMonitorHover(false);ready=false;cancel();monitorSurface?.detach(true);stage='fallback';callbacks.error('The 3D connection was interrupted.');}
  renderer.domElement.addEventListener('webglcontextlost',contextLost);
  if(callbacks.screenElement)renderer.domElement.style.pointerEvents='none';
  host.style.touchAction='none';
  const roomCamera=new THREE.PerspectiveCamera(35,1,.03,250), lookTarget=ROOM_TARGET.clone();
  let expanded=false,pendingChoice='';
  const wantsOverlay=()=>Boolean(monitorSurface&&expanded&&host.clientWidth<=760);
  function travelling(value){
    callbacks.screenElement?.classList.toggle('monitor-travelling',value);
    callbacks.screenElement?.setAttribute('aria-busy',String(value));
  }
  function settlePresentation(finish){
    // Align the physical screen first; move the same page through our existing
    // cancellable transition controller before declaring the interface ready.
    const overlay=wantsOverlay();
    if(monitorSurface&&(overlay?!monitorSurface.overlay:monitorSurface.expanded)){
      if(reduced){monitorSurface.snap(overlay,roomCamera);finish();return;}
      monitorSurface.animate(transition(()=>settlePresentation(finish)),overlay,overlay ? .55 : .45);
    }else finish();
  }
  const homePosition=()=>ROOM_TARGET.clone().add(ROOM_POS.clone().sub(ROOM_TARGET).multiplyScalar(1.45*(roomCamera.aspect<1.2?Math.min(1.65,1.18/roomCamera.aspect):1)));
  const clock=new THREE.Clock();
  const introState={value:0},hover=new THREE.Vector2(),hoverView=new THREE.Vector2(),rotation=new THREE.Vector2();
  let introTarget=0,introTween=null,introEntry=null;
  const flightDuration=6.15,entryDuration=4,introDuration=flightDuration+entryDuration;
  const homeFov=()=>roomCamera.aspect<1.2?Math.min(60,35+(1.2-roomCamera.aspect)*30):35;
  const focusFov=()=>homeFov()*(expanded ? 0.98 : 0.92);
  function setMonitorHover(value){
    const next=Boolean(value)&&stage==='room';
    if(next===monitorHovered)return;
    monitorHovered=next;
    callbacks.screenElement?.classList.toggle('monitor-hover',next);
  }
  const resize=()=>{
    const w=host.clientWidth||window.innerWidth,h=host.clientHeight||window.innerHeight;
    const ratio=Math.min(window.devicePixelRatio,w<760?1.25:1.6);
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    const renderSize=renderer.getSize(new THREE.Vector2());
    if(renderSize.x!==w||renderSize.y!==h)renderer.setSize(w,h);
    roomCamera.aspect=w/h;
    if(cityCamera){cityCamera.aspect=w/h;cityCamera.updateProjectionMatrix();}
    if(cameraDestination){
      const next=cameraDestination.kind==='home'?{pos:homePosition(),target:ROOM_TARGET,fov:homeFov()}:focusPose();
      cameraDestination.pos.copy(next.pos);cameraDestination.target.copy(next.target);cameraDestination.fov=next.fov;
      cameraDestination.rebase();
    }else if(stage==='reader'){
      const {pos,target,fov}=focusPose();roomCamera.position.copy(pos);lookTarget.copy(target);roomCamera.fov=fov;
    }else{
      if(stage!=='city'&&stage!=='welcome'&&stage!=='transition')roomCamera.fov=homeFov();
      if(stage==='room'){roomCamera.position.copy(homePosition());lookTarget.copy(ROOM_TARGET);}
    }
    roomCamera.updateProjectionMatrix();
    monitorSurface?.resize(w,h);
    if(readerOpen)publishRect();
  };
  const screenRect=(camera=roomCamera)=>{
    if(!screenBox)return null; camera.updateMatrixWorld(true);const {min,max}=screenBox;
    const pts=[[min.x,min.y,max.z],[max.x,max.y,max.z]].map(p=>vec(p).project(camera));
    const w=host.clientWidth,h=host.clientHeight;return {left:(pts[0].x+1)*w/2,top:(1-pts[1].y)*h/2,width:(pts[1].x-pts[0].x)*w/2,height:(pts[1].y-pts[0].y)*h/2};
  };
  function focusPose(){
    if(!screenBox)return;const size=screenBox.getSize(new THREE.Vector3()),center=screenBox.getCenter(new THREE.Vector3());
    const fov=focusFov(),vfov=THREE.MathUtils.degToRad(homeFov()),aspect=roomCamera.aspect;
    const distance=Math.max(size.y/(2*Math.tan(vfov/2)),size.x/(2*Math.tan(vfov/2)*aspect))*(expanded?1.025:1.18);
    const pos=new THREE.Vector3(center.x,center.y,screenBox.max.z+distance),target=new THREE.Vector3(center.x,center.y,screenBox.max.z);
    return {pos,target,fov};
  }
  function publishRect(){
    if(!readerOpen)return;
    roomCamera.lookAt(lookTarget);
    const rect=screenRect();if(!rect)return;
    const signature=Object.values(rect).map(v=>v.toFixed(1)).join(',');
    if(signature!==lastRect){lastRect=signature;callbacks.rect(rect);}
  }
  function showReader(visible){readerOpen=visible;lastRect='';if(visible)publishRect();callbacks.reader?.(visible);}
  function cancel({keepReader=false}={}){
    generation++;timeline?.kill();timeline=null;cameraDestination=null;pendingChoice='';travelling(false);introTween?.kill();introTween=null;renderer.domElement.dataset.introMoving='false';
    mouse?.stop();typing?.stopFading().setEffectiveWeight(1);
    renderer.domElement.style.cursor='default';
    if(!disposed&&!keepReader)showReader(false);
    return generation;
  }
  function transition(onComplete){
    const token=generation;
    const next=gsap.timeline({onComplete:()=>{
      if(disposed||generation!==token||timeline!==next)return;
      timeline=null;cameraDestination=null;onComplete?.();
    }});
    timeline=next;return next;
  }
  function animateCamera(tl,pos,target,duration,{at=0,kind='focus',fov=kind==='home'?homeFov():focusFov(),syncReader=true,from=roomCamera.position.clone(),fromTarget=lookTarget.clone()}={}){
    const progress={value:0};
    const destination={pos:pos.clone(),target:target.clone(),fov,kind};cameraDestination=destination;
    let fromFov=roomCamera.fov,startProgress=0;
    destination.rebase=()=>{from.copy(roomCamera.position);fromTarget.copy(lookTarget);fromFov=roomCamera.fov;startProgress=progress.value;};
    // One eased playhead drives the camera pose and lens, including after an interruption.
    tl.to(progress,{value:1,duration,ease:'power2.inOut',onUpdate:()=>{
      const value=startProgress>=1?1:(progress.value-startProgress)/(1-startProgress);
      roomCamera.position.lerpVectors(from,destination.pos,value);
      lookTarget.lerpVectors(fromTarget,destination.target,value);
      roomCamera.fov=THREE.MathUtils.lerp(fromFov,destination.fov,value);
      roomCamera.updateProjectionMatrix();
      roomCamera.lookAt(lookTarget);
      if(syncReader)publishRect();
    }},at);
  }
  function beginTyping(){
    mouse?.stop();if(!typing)return;
    typing.reset().setEffectiveWeight(1).setLoop(THREE.LoopRepeat,Infinity).play();typing.paused=reduced;
  }
  function enterRoom(){
    if(!ready||disposed)return;
    cancel();entrance.setOpen(1);beginTyping();host.style.touchAction='auto';
    introState.value=1;introTarget=1;renderer.domElement.dataset.introProgress='1.0000';
    roomCamera.position.copy(homePosition());lookTarget.copy(ROOM_TARGET);
    roomCamera.fov=homeFov();roomCamera.updateProjectionMatrix();roomCamera.lookAt(lookTarget);
    stage='room';callbacks.stage(stage);
  }
  function sampleFlight(time){
    cameraAction.time=time;cityMixer.update(0);city.updateMatrixWorld(true);
    const pos=cityCamera.getWorldPosition(new THREE.Vector3()),direction=cityCamera.getWorldDirection(new THREE.Vector3());
    return {pos,target:pos.clone().addScaledVector(direction,Math.max(1,pos.distanceTo(ROOM_TARGET))),fov:cityCamera.fov};
  }
  function prepareIntro(){
    const previous=sampleFlight(flightDuration-.05),end=sampleFlight(flightDuration);
    introEntry={...end,velocity:end.pos.clone().sub(previous.pos).divideScalar(.05)};
    sampleFlight(0);
  }
  function introPose(){
    const time=introState.value*introDuration;
    if(time<=flightDuration){
      const pose=sampleFlight(time);roomCamera.position.copy(pose.pos);lookTarget.copy(pose.target);roomCamera.fov=pose.fov;
      entrance.setOpen(0);
    }else{
      const t=(time-flightDuration)/entryDuration,smooth=t*t*(3-2*t);
      entryPosition(roomCamera.position,introEntry.pos,introEntry.velocity,homePosition(),t,entryDuration);
      lookTarget.lerpVectors(introEntry.target,ROOM_TARGET,smooth);
      roomCamera.fov=THREE.MathUtils.lerp(introEntry.fov,homeFov(),smooth);
      entrance.approach(roomCamera.position.z);
    }
    // Mouse-look stays outside; align with the opening before crossing it.
    const weight=reduced||stage!=='city'?0:1-THREE.MathUtils.smoothstep(introState.value,.5,.72);
    if(weight){
      const direction=lookTarget.clone().sub(roomCamera.position),spherical=new THREE.Spherical().setFromVector3(direction);
      spherical.theta+=(hoverView.x+rotation.x)*.16*weight;
      spherical.phi=THREE.MathUtils.clamp(spherical.phi+(hoverView.y+rotation.y)*.1*weight,.05,Math.PI-.05);
      lookTarget.copy(roomCamera.position).add(direction.setFromSpherical(spherical));
    }
    roomCamera.updateProjectionMatrix();
    renderer.domElement.dataset.introProgress=introState.value.toFixed(4);
  }
  function scroll(amount){
    if(stage!=='city'||disposed||!Number.isFinite(amount))return;
    introTarget=THREE.MathUtils.clamp(introTarget+amount,0,1);introTween?.kill();renderer.domElement.dataset.introMoving='true';
    introTween=gsap.to(introState,{value:introTarget,duration:reduced?0:.65,ease:'power2.out',onComplete:()=>{
      introTween=null;renderer.domElement.dataset.introMoving='false';if(stage==='city'&&introState.value>=1)enterRoom();
    }});
  }
  function replay(){suspended=false;
    if(!ready||disposed)return;setMonitorHover(false);monitorSurface?.detach(false);host.style.touchAction='none';cancel();typing?.stop();entrance.setOpen(0);
    introState.value=0;introTarget=0;hover.set(0,0);hoverView.set(0,0);rotation.set(0,0);
    cityActions.forEach(a=>{a.reset().play();a.paused=reduced||a===cameraAction;});
    prepareIntro();stage='welcome';introPose();if(!preparing)callbacks.stage(stage);
  }
  function start(){suspended=false;
    if(!ready||disposed||stage!=='welcome')return;
    cancel();stage='city';callbacks.stage(stage);introPose();
  }
  function choose(chapter,{openHome=false,fullView=false}={}){suspended=false;
    if(!ready||disposed)return;
    const choice=chapter.id+':'+Boolean(fullView);
    if(stage==='switching'&&pendingChoice===choice)return;
    setMonitorHover(false);
    monitorSurface?.resume();
    if(stage==='city'||stage==='transition'||stage==='welcome')enterRoom(true);
    if(chapter.id==='home'&&!openHome){screenData?.draw(chapter);back();return;}
    const alreadyReading=readerOpen;cancel({keepReader:alreadyReading});expanded=fullView;screenData?.draw(chapter);
    pendingChoice=choice;travelling(true);stage='switching';callbacks.stage(stage);
    const finish=()=>{pendingChoice='';travelling(false);showReader(true);stage='reader';callbacks.stage(stage);};
    const {pos,target,fov}=focusPose();
    if(reduced){roomCamera.position.copy(pos);lookTarget.copy(target);roomCamera.fov=fov;roomCamera.updateProjectionMatrix();roomCamera.lookAt(lookTarget);beginTyping();settlePresentation(finish);return;}
    const tl=transition(()=>settlePresentation(finish));
    // Use the clip's real length. Gesture and zoom overlap from the first frame.
    const gestureDuration=!alreadyReading&&mouse?mouse.getClip().duration/Math.max(.01,Math.abs(mouse.timeScale)):0;
    const duration=alreadyReading ? .55 : Math.max(1.65,gestureDuration);
    if(gestureDuration){
      beginTyping();mouse.reset().setLoop(THREE.LoopOnce,1).setEffectiveWeight(0).play();mouse.paused=true;
      tl.to(mouse,{time:mouse.getClip().duration,duration:gestureDuration,ease:'none'},0);
      tl.to(mouse,{weight:1,duration:.16,ease:'sine.inOut'},0);
      if(typing)tl.to(typing,{weight:0,duration:.16,ease:'sine.inOut'},0);
      tl.to(mouse,{weight:0,duration:.2,ease:'sine.inOut'},gestureDuration-.2);
      if(typing)tl.to(typing,{weight:1,duration:.2,ease:'sine.inOut'},gestureDuration-.2);
      tl.call(beginTyping,[],gestureDuration);
    }
    const restore=monitorSurface?.expanded&&!wantsOverlay()?monitorSurface.animate(tl,false,.45):0;
    animateCamera(tl,pos,target,duration,{fov,at:restore});
  }
  function back(){suspended=false;
    if(!ready||disposed||stage==='returning')return;setMonitorHover(false);cancel();expanded=false;travelling(true);beginTyping();stage='returning';callbacks.stage(stage);
    const finish=()=>{travelling(false);stage='room';callbacks.stage(stage);};
    if(reduced){roomCamera.position.copy(homePosition());lookTarget.copy(ROOM_TARGET);roomCamera.fov=homeFov();roomCamera.updateProjectionMatrix();roomCamera.lookAt(lookTarget);monitorSurface?.snap(false,roomCamera);finish();return;}
    const tl=transition(finish),restore=monitorSurface?.animate(tl,false,.45)||0;
    animateCamera(tl,homePosition(),ROOM_TARGET,1.15,{kind:'home',at:restore});
  }
  function fullView(value){
    if(stage!=='reader'||disposed)return;cancel({keepReader:true});expanded=value;travelling(true);
    const {pos,target,fov}=focusPose();
    const finish=()=>{travelling(false);publishRect();};
    if(reduced){roomCamera.position.copy(pos);lookTarget.copy(target);roomCamera.fov=fov;roomCamera.updateProjectionMatrix();roomCamera.lookAt(lookTarget);settlePresentation(finish);return;}
    const tl=transition(()=>settlePresentation(finish)),restore=monitorSurface?.expanded&&!wantsOverlay()?monitorSurface.animate(tl,false,.45):0;
    animateCamera(tl,pos,target,.8,{fov,syncReader:true,at:restore});
  }
  function setTheme(mode){if(disposed)return;themeMode=mode==='day'?'day':'night';renderer.domElement.dataset.sceneTheme=themeMode;sceneTheme?.set(themeMode,reduced);}
  function suspend(){suspended=true;if(!ready||disposed)return;setMonitorHover(false);monitorSurface?.detach(true);cancel();beginTyping();stage='room';callbacks.stage(stage);}
  function motionChanged(event){
    reduced=event.matches;
    if(reduced)sceneTheme?.set(themeMode,true);
    if(!reduced){if(typing)typing.paused=false;if(stage==='welcome')cityActions.forEach(a=>{a.paused=a===cameraAction;});return;}
    if(stage==='city'){introTween?.progress(1);cityActions.forEach(a=>{a.paused=true;});hoverView.set(0,0);introPose();return;}
    if(stage==='transition'){enterRoom();return;}
    if(stage==='welcome'){cityActions.forEach(a=>{a.paused=true;});return;}
    // Finish the current intent rather than letting a cancelled callback revive it later.
    const pending=timeline;if(pending)pending.totalTime(pending.totalDuration());
    typing&&(typing.paused=true);mouse?.stop();
  }
  motionQuery.addEventListener('change',motionChanged);
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  let down=null,dragged=false;const fingers=new Map();
  const pinchDistance=()=>{const [a,b]=[...fingers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  function pointerDown(e){
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(stage==='city')host.setPointerCapture(e.pointerId);
    if(fingers.size>1){dragged=true;return;}
    down={x:e.clientX,y:e.clientY,id:e.pointerId};dragged=false;
  }
  function hitMonitor(e){
    if(stage!=='room'||!screenPlane)return false;
    const rect=renderer.domElement.getBoundingClientRect();
    const point=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
    const raycaster=new THREE.Raycaster();raycaster.setFromCamera(point,roomCamera);
    if(!raycaster.intersectObject(screenPlane).length)return false;
    if(!monitorSurface)return true;
    const first=raycaster.intersectObject(room,true).find(hit=>{
      for(let object=hit.object;object;object=object.parent)if(!object.visible)return false;
      return true;
    });
    return first?.object===screenPlane;
  }
  function protectScreen(e){
    if(e.type==='click'&&e.detail===0)return; // Keyboard activation has no ray position.
    if(stage==='room'&&e.target.closest?.('.monitor-surface')&&((e.type==='click'&&dragged)||!hitMonitor(e))){
      e.preventDefault();e.stopPropagation();
    }
  }
  function pointerMove(e){
    const previous=fingers.get(e.pointerId),oldDistance=pinchDistance();
    if(previous)fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>7)dragged=true;
    if(stage==='city'){
      setMonitorHover(false);
      const rect=renderer.domElement.getBoundingClientRect();
      if(fingers.size>1&&oldDistance>0){scroll(Math.log(pinchDistance()/oldDistance)*.65);}
      else if(previous&&down){
        rotation.x=THREE.MathUtils.clamp(rotation.x-(e.clientX-previous.x)/rect.width*3,-1.5,1.5);
        if(e.pointerType==='touch')scroll((previous.y-e.clientY)/900);
        else rotation.y=THREE.MathUtils.clamp(rotation.y-(e.clientY-previous.y)/rect.height*3,-1.5,1.5);
      }else if(e.pointerType!=='touch')hover.set((e.clientX-rect.left)/rect.width*2-1,(e.clientY-rect.top)/rect.height*2-1);
      renderer.domElement.style.cursor=down?'grabbing':'grab';return;
    }
    const overMonitor=hitMonitor(e);setMonitorHover(overMonitor);renderer.domElement.style.cursor=overMonitor?'pointer':'default';
  }
  function pointer(e){
    fingers.delete(e.pointerId);
    if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);
    const click=down&&down.id===e.pointerId&&!dragged&&fingers.size===0;down=null;
    if(!click||stage!=='room'||!screenPlane||e.target.closest?.('button,a,input,select,textarea,[data-monitor-interactive]'))return;if(hitMonitor(e))callbacks.monitorClick();
  }
  function pointerCancel(e){fingers.delete(e.pointerId);down=null;dragged=true;}
  function pointerLeave(){hover.set(0,0);setMonitorHover(false);}
  function wheel(e){
    if(stage!=='city')return;e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1);
    scroll(THREE.MathUtils.clamp(pixels/(e.ctrlKey?-550:3600),-.22,.22));
  }
  function introKey(e){
    if(stage!=='city'||e.altKey||e.metaKey||e.ctrlKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName))return;
    const step={ArrowDown:.1,PageDown:.2,' ':.15,'+':.1,'=':.1,ArrowUp:-.1,PageUp:-.2,'-':-.1}[e.key];
    if(step!==undefined){e.preventDefault();scroll(step);}
  }
  host.addEventListener('pointerdown',pointerDown);host.addEventListener('pointermove',pointerMove);host.addEventListener('pointerup',pointer);host.addEventListener('pointercancel',pointerCancel);
  host.addEventListener('pointerdown',protectScreen,true);host.addEventListener('click',protectScreen,true);host.addEventListener('wheel',protectScreen,{capture:true,passive:false});
  host.addEventListener('pointerleave',pointerLeave);window.addEventListener('wheel',wheel,{passive:false});window.addEventListener('keydown',introKey);
  const manager=new THREE.LoadingManager();const loader=new GLTFLoader(manager);
  const modelProgress=[{loaded:0,total:0},{loaded:0,total:0}];
  let reportedProgress=0;
  const reportProgress=value=>{
    const next=Math.min(99,Math.max(reportedProgress,Math.floor(value)));
    if(next>reportedProgress){reportedProgress=next;callbacks.progress(next);}
  };
  manager.onProgress=(_,loaded,total)=>reportProgress(total?loaded/total*98:0);
  const loadModel=(url,index)=>loader.loadAsync(url,event=>{
    if(event.total>0){
      modelProgress[index]={loaded:Math.min(event.loaded,event.total),total:event.total};
      if(modelProgress.every(model=>model.total>0)){
        const loadedBytes=modelProgress.reduce((sum,model)=>sum+model.loaded,0);
        const totalBytes=modelProgress.reduce((sum,model)=>sum+model.total,0);
        reportProgress(loadedBytes/totalBytes*98);
      }
    }
  });
  Promise.all([loadModel(MODEL_URLS.city,0),loadModel(MODEL_URLS.room,1)]).then(async([c,r])=>{
    if(disposed)return;city=c.scene;room=r.scene;city.background=new THREE.Color('#151b32');room.background=null;entrance=connectEntrance(city,room);illuminate(city,false);illuminate(room,true);
    await new Promise(resolve=>requestAnimationFrame(resolve));if(disposed)return;
    cityCamera=c.cameras[0];if(!cityCamera)throw new Error('City camera not found');cityCamera.near=.05;cityCamera.far=400;
    cityMixer=new THREE.AnimationMixer(city);c.animations.forEach(clip=>{let a=cityMixer.clipAction(clip);if(clip.name.toLowerCase().includes('camera')){cameraAction=a;a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}else a.setLoop(THREE.LoopRepeat,Infinity);cityActions.push(a);a.play();});
    const studentAnimations=prepareStudentAnimations(room,r.animations);
    await new Promise(resolve=>requestAnimationFrame(resolve));if(disposed)return;
    roomMixer=new THREE.AnimationMixer(room);const t=studentAnimations.find(a=>a.name==='Typing'),m=studentAnimations.find(a=>a.name==='MouseUse');if(t)typing=roomMixer.clipAction(t);if(m)mouse=roomMixer.clipAction(m);
    room.updateMatrixWorld(true);let monitor;room.traverse(o=>{if(o.name.includes('WEB_SCREEN'))monitor=o;if(o.name.replaceAll(' ','_')==='Right_wall')rightWall=o;});if(!monitor)throw new Error('Monitor mesh not found');
    screenBox=new THREE.Box3().setFromObject(monitor);const size=screenBox.getSize(new THREE.Vector3()),center=screenBox.getCenter(new THREE.Vector3());screenData=callbacks.screenElement?null:makeScreen();screenData?.draw(callbacks.initialChapter);
    const screenMaterial=callbacks.screenElement
      ?new THREE.MeshBasicMaterial({color:0x000000,opacity:0,blending:THREE.NoBlending,toneMapped:false})
      :new THREE.MeshBasicMaterial({map:screenData.texture,toneMapped:false});
    screenPlane=new THREE.Mesh(new THREE.PlaneGeometry(size.x*SCREEN_FILL,size.y*SCREEN_FILL),screenMaterial);screenPlane.position.set(center.x,center.y,screenBox.max.z+.0025);room.add(screenPlane);
    if(callbacks.screenElement){
      monitorSurface=createMonitorSurface({host,element:callbacks.screenElement,size:size.clone().multiplyScalar(SCREEN_FILL),position:screenPlane.position});
    }
    sceneTheme=createSceneTheme({city,room,glass:entrance.windowScene,renderer,onUpdate:day=>{renderer.domElement.dataset.daylight=day.toFixed(3);}});
    const warmupStart=performance.now();performance.mark('memoir-warmup-start');
    await sceneTheme.prepare(roomCamera);if(disposed)return;
    const textures=new Set();
    for(const scene of [city,room,entrance.windowScene])scene.traverse(object=>{for(const material of Array.isArray(object.material)?object.material:[object.material])if(material)for(const value of Object.values(material))if(value?.isTexture)textures.add(value);});
    let batch=performance.now();
    for(const texture of textures){
      renderer.initTexture(texture);
      if(performance.now()-batch>8){await new Promise(resolve=>requestAnimationFrame(resolve));if(disposed)return;batch=performance.now();}
    }
    renderer.domElement.dataset.sceneTheme=themeMode;sceneTheme.set(themeMode,true);
    // Draw the actual startup pose while concealed. Compilation alone does not
    // upload textures or allocate the first shadow/render targets.
    ready=true;resize();replay();reportProgress(99);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(disposed)return;
    preparing=false;renderer.domElement.dataset.ready='true';
    renderer.domElement.dataset.readyAt=performance.now().toFixed(1);
    renderer.domElement.dataset.warmupMs=(performance.now()-warmupStart).toFixed(1);
    performance.mark('memoir-scene-ready');
    callbacks.progress(100);callbacks.stage(stage);callbacks.ready();
  }).catch(err=>{if(!disposed)callbacks.error(err.message);});
  let renderedFrames=0;
  renderer.domElement.dataset.renderedFrames='0';
  function render(){
    if(disposed)return;frame=requestAnimationFrame(render);const elapsed=clock.getDelta(),dt=document.hidden||suspended?0:Math.min(elapsed,.05);if(!ready)return;
    cityMixer.update(dt);roomMixer.update(dt);
    if(stage==='city'){
      hoverView.x=THREE.MathUtils.damp(hoverView.x,hover.x,8,dt);
      hoverView.y=THREE.MathUtils.damp(hoverView.y,hover.y,8,dt);
      introPose();
    }
    roomCamera.lookAt(lookTarget);roomCamera.updateMatrixWorld(true);
    renderer.domElement.dataset.cameraPosition=roomCamera.position.toArray().map(v=>v.toFixed(3)).join(',');
    renderer.domElement.dataset.cameraTarget=lookTarget.toArray().map(v=>v.toFixed(3)).join(',');
    renderer.domElement.dataset.cameraFov=roomCamera.fov.toFixed(3);
    if(rightWall)rightWall.visible=roomCamera.position.x<3.5;
    // Both scenes use this same camera and depth buffer. The facade genuinely
    // occludes the room until the camera passes through its smaller opening.
    // The two preparation frames intentionally render through the opacity
    // curtain; ordinary hidden surfaces still never submit invisible passes.
    const visible=preparing||!suspended&&isRenderVisible(renderer.domElement);
    renderer.domElement.dataset.renderState=visible?'visible':'hidden';
    // Keep mixers, camera and theme intent current while the editorial page
    // fully hides this surface. Avoid queuing invisible daylight shadow passes.
    if(visible){
      renderer.render(city,roomCamera);
      renderer.autoClear=false;renderer.render(room,roomCamera);
      renderer.render(entrance.windowScene,roomCamera);renderer.autoClear=true;
      renderer.domElement.dataset.renderedFrames=String(++renderedFrames);
      renderer.domElement.dataset.renderedDaylight=renderer.domElement.dataset.daylight;
    }
    monitorSurface?.render(roomCamera);
  }render();
  return {choose,back,replay,start,scroll,fullView,suspend,setTheme,setOverlay:()=>{if(stage==='reader'&&!timeline)settlePresentation(()=>{});},skip:()=>enterRoom(true),draw:(chapter)=>screenData?.draw(chapter),dispose(){setMonitorHover(false);disposed=true;renderer.domElement.removeEventListener('webglcontextlost',contextLost);monitorSurface?.dispose();sceneTheme?.dispose();host.removeEventListener('pointerdown',protectScreen,true);host.removeEventListener('click',protectScreen,true);host.removeEventListener('wheel',protectScreen,true);cancelAnimationFrame(frame);cancel();observer.disconnect();motionQuery.removeEventListener('change',motionChanged);roomMixer?.stopAllAction();cityMixer?.stopAllAction();host.removeEventListener('pointerdown',pointerDown);host.removeEventListener('pointermove',pointerMove);host.removeEventListener('pointerup',pointer);host.removeEventListener('pointercancel',pointerCancel);host.removeEventListener('pointerleave',pointerLeave);window.removeEventListener('wheel',wheel);window.removeEventListener('keydown',introKey);renderer.dispose();renderer.domElement.remove();const released=new Set();const release=value=>{if(value&&!released.has(value)){released.add(value);value.dispose?.();}};for(const scene of [city,room,entrance?.windowScene])scene?.traverse(o=>{if(o.isMesh){release(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){for(const value of Object.values(m))if(value?.isTexture)release(value);release(m);}}});screenData?.texture.dispose();}};
}
