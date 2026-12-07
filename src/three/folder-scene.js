import * as THREE from 'three';
import {CSS3DObject,CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js';
import gsap from '../utils/animation-clock.js';
import {folders,folderPoses} from '../data/folders.js';
import {isRenderVisible} from './render-visibility.js';
import {archiveLayout} from './archive-layout.js';

const W=292,H=180,rad=THREE.MathUtils.degToRad;
function retainInk(paper){
  const content=paper.querySelector('.folder-copy');if(!content)return ()=>{};
  const copy=content.cloneNode(true),visibility=content.style.visibility;
  copy.inert=true;copy.setAttribute('aria-hidden','true');
  Object.assign(copy.style,{position:'absolute',inset:'0',zIndex:'1'});
  content.style.visibility='hidden';paper.append(copy);
  return ()=>{copy.remove();content.style.visibility=visibility;};
}
function outline(tab=false){
  const s=new THREE.Shape(),x=-W/2,y=-H/2,r=9;
  s.moveTo(x+r,y);s.lineTo(x+W-r,y);s.quadraticCurveTo(x+W,y,x+W,y+r);
  s.lineTo(x+W,y+H-r);s.quadraticCurveTo(x+W,y+H,x+W-r,y+H);
  if(tab){s.lineTo(x+108,y+H);s.lineTo(x+99,y+H+17);s.quadraticCurveTo(x+96,y+H+20,x+90,y+H+20);s.lineTo(x+15,y+H+20);s.quadraticCurveTo(x,y+H+20,x,y+H+10);}
  else{s.lineTo(x+r,y+H);s.quadraticCurveTo(x,y+H,x,y+H-r);}
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
function labelTexture(folder,inside=false){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=640;
  const c=canvas.getContext('2d'),light=['#23375F','#B84A38'].includes(folder.color);
  c.fillStyle=folder.color;c.fillRect(0,0,1024,640);c.fillStyle=light?'#FCF6E7':'#25314B';
  c.font='20px Manrope';c.fillText(inside?'MEMOIR':'COLLEGE ARCHIVE',62,80);
  c.font=`${inside?270:138}px "Archivo Black", sans-serif`;c.fillText(inside?folder.number:folder.label,52,inside?430:355,920);
  c.globalAlpha=.5;c.fillRect(62,492,900,2);c.globalAlpha=1;c.font='25px Manrope';c.fillText(inside?folder.label:`NO. ${folder.number}`,62,548);
  c.textAlign='right';c.fillText(inside?'PERSONAL ARCHIVE':'MEMOIR',962,548);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

// All scene coordinates are reference-frame units. A single timeline owns each
// operation; new requests replace the pending intent, never the in-flight pose.
export function createFolderScene(host,paper,onState,hooks={}){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let disposed=false,current=-1,pending=-1,busy=false,zoomed=false,timeline=null,raf=0,viewW=1440,viewH=900,portrait=false,attached=false,phase='idle',dirty=true,presentationHeld=false,releaseInk=()=>{};
  const resources=new Set(),textures=[],records=[];
  const keep=value=>(resources.add(value),value);
  const material=(color,extra={})=>keep(new THREE.MeshStandardMaterial({color,roughness:.88,metalness:0,...extra}));
  let renderer,recovery=null,recoveryPaperTransform='';
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}catch{return canvasFallback(host,paper,onState,hooks);}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;renderer.setClearColor(0,0);
  const canvas=renderer.domElement;canvas.className='archive-canvas';canvas.setAttribute('aria-label',`${folders.length} three-dimensional college archive folders`);host.append(canvas);
  const css=new CSS3DRenderer();css.domElement.className='archive-projection';host.append(css.domElement);
  const scene=new THREE.Scene(),overlay=new THREE.Scene(),camera=new THREE.PerspectiveCamera(20,1,1,30000);
  const documentSurface=new CSS3DObject(paper);overlay.add(documentSurface);paper.style.width=`${W}px`;paper.style.height=`${H}px`;
  const steel=material('#E4E1DC',{metalness:.45,roughness:.43}),bolt=material('#9B968F',{metalness:.7,roughness:.4}),ivory=material('#FCF6E7');
  const coverGeo=keep(new THREE.ExtrudeGeometry(outline(),{depth:3,bevelEnabled:true,bevelSize:1.4,bevelThickness:1,bevelSegments:2,steps:1,curveSegments:5}));
  const backGeo=keep(new THREE.ExtrudeGeometry(outline(true),{depth:3,bevelEnabled:true,bevelSize:1.5,bevelThickness:1,bevelSegments:2,steps:1,curveSegments:5}));
  const pageGeo=keep(new THREE.BoxGeometry(W-13,H-13,1.4)),labelGeo=keep(new THREE.PlaneGeometry(W-4,H-4));
  function mesh(geometry,mat,parent,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function box(w,h,d,mat,parent,x=0,y=0,z=0){return mesh(keep(new THREE.BoxGeometry(w,h,d)),mat,parent,x,y,z);}
  folders.forEach((data,i)=>{
    const root=new THREE.Group(),card=material(data.color);scene.add(root);
    mesh(backGeo,card,root,0,0,-12);
    for(let j=0;j<5;j++)mesh(pageGeo,ivory,root,(j%2)*1.2,(j%3)*.8,-6+j*3);
    const hinge=new THREE.Group();hinge.position.set(-W/2,0,10);root.add(hinge);mesh(coverGeo,card,hinge,W/2,0,0);
    const maps=[labelTexture(data),labelTexture(data,true)];textures.push(...maps);
    const labelMats=maps.map(map=>keep(new THREE.MeshStandardMaterial({map,roughness:.95,side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));
    // Beveled cardstock reaches z=4 / -1. Decals need real clearance as well
    // as a depth offset; their own cover must not cast shadow acne onto ink.
    const front=mesh(labelGeo,labelMats[0],hinge,W/2,0,5.5);
    const inner=mesh(labelGeo,labelMats[1],hinge,W/2,0,-2.5);inner.rotation.y=Math.PI;
    for(const label of [front,inner]){label.castShadow=false;label.receiveShadow=false;}
    records.push({root,hinge,maps,index:i,original:null});root.traverse(o=>{o.userData.folder=i;});
  });
  scene.add(new THREE.AmbientLight('#fff5df',1.5));scene.add(new THREE.HemisphereLight('#fff6e7','#9b503c',2));
  const key=new THREE.DirectionalLight('#fff8ee',3.5);key.position.set(-600,900,1800);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-1300,right:1300,top:1500,bottom:-1500,near:100,far:5000});key.shadow.bias=-.0002;key.shadow.normalBias=1;scene.add(key);
  const fill=new THREE.DirectionalLight('#e9f2ff',1.3);fill.position.set(900,300,1000);scene.add(fill);
  const ground=mesh(keep(new THREE.PlaneGeometry(10000,10000)),keep(new THREE.ShadowMaterial({opacity:.14})),scene,0,0,-100);ground.castShadow=false;
  const rail=new THREE.Group();scene.add(rail);
  box(3200,15,32,steel,rail,0,5,0);box(3200,7,48,bolt,rail,0,-8,0);
  const boltGeo=keep(new THREE.CylinderGeometry(4,4,5,8));
  for(let x=-1550;x<1600;x+=100){const b=mesh(boltGeo,bolt,rail,x,5,19);b.rotation.x=Math.PI/2;}
  const trolley=new THREE.Group();scene.add(trolley);
  const bodyGeo=keep(new THREE.ExtrudeGeometry((()=>{const s=new THREE.Shape();s.moveTo(-28,-16);s.lineTo(28,-16);s.quadraticCurveTo(38,-16,38,-6);s.lineTo(38,14);s.quadraticCurveTo(38,24,28,24);s.lineTo(-28,24);s.quadraticCurveTo(-38,24,-38,14);s.lineTo(-38,-6);s.quadraticCurveTo(-38,-16,-28,-16);return s;})(),{depth:28,bevelEnabled:true,bevelSize:3,bevelThickness:3,bevelSegments:3,steps:1}));
  mesh(bodyGeo,steel,trolley,0,0,-14);
  for(const x of [-23,23]){const wheel=mesh(keep(new THREE.CylinderGeometry(11,11,10,20)),bolt,trolley,x,24,0);wheel.rotation.x=Math.PI/2;}
  box(35,5,2,bolt,trolley,0,3,18);
  const cable=mesh(keep(new THREE.CylinderGeometry(1.8,1.8,1,10)),bolt,scene);
  const gripper=new THREE.Group();scene.add(gripper);box(27,10,18,steel,gripper);
  const jawL=box(5,22,12,bolt,gripper,-13,-12),jawR=box(5,22,12,bolt,gripper,13,-12);
  const rig={x:0,y:0,z:60,gripY:0,spread:1};
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),grip=new THREE.Vector3(),matrix=new THREE.Matrix4(),cableStart=new THREE.Vector3(),cableEnd=new THREE.Vector3(),axisY=new THREE.Vector3(0,1,0);
  let lastPose=null,observer,paperSuppressed=false,restorePending=null,fontsReady=false,rebasePending=false,parkOnReturn=true,lastSize='';
  const waiters=new Set();
  function getState(){if(recovery)return recovery.getState();return {current,zoomed,busy,phase,animationTime:timeline?.totalTime()??null,fontsReady};}
  function flush(){if(fontsReady&&!busy&&pending===current&&restorePending===null){waiters.forEach(resolve=>resolve(!disposed));waiters.clear();}}
  function whenSettled(){if(recovery)return recovery.whenSettled();return disposed?Promise.resolve(false):fontsReady&&!busy&&pending===current&&restorePending===null?Promise.resolve(true):new Promise(resolve=>waiters.add(resolve));}
  function notify(){if(disposed)return;dirty=true;paper.inert=phase!=='open'||paperSuppressed;onState({selected:current,phase,zoomed,fallback:false});host.dataset.phase=phase;host.dataset.selected=String(current);}
  function duration(t){return motion.matches?0:t;}
  function makeTimeline(done){busy=true;host.dataset.animating='true';timeline=gsap.timeline({onUpdate:()=>{dirty=true;},onComplete:()=>{timeline=null;busy=false;dirty=true;host.dataset.animating='false';done?.();if(rebasePending){rebasePending=false;lastSize='';resize();}drain();flush();}},{wallTime:true,checkpoints:['opening-ink']});return timeline;}
  function pose(){
    const scale=portrait?viewW*.75/W:Math.min(1.18,viewW/1150);
    return {position:{x:portrait?viewW*.035:110,y:portrait?viewH*.12:85,z:160},rotation:{x:rad(-2),y:0,z:0},scale};
  }
  function zoomPose(){
    const perspective=(camera.position.length()-160)/camera.position.length();
    const scale=(portrait?viewW*.91/W:viewW*.89/540)*perspective;
    return {position:{x:portrait?0:scale*112,y:portrait?viewH*.12:-70,z:160},rotation:{x:0,y:0,z:0},scale};
  }
  function fittedZoom(record){
    const target=zoomPose(),saved={position:record.root.position.clone(),rotation:record.root.rotation.clone(),scale:record.root.scale.clone()},point=new THREE.Vector3();
    // Opening brings the left cover closer to the perspective camera. Fit its
    // actual vertices instead of estimating the spread as a flat rectangle.
    for(let n=0;n<5;n++){
      setPose(record,target);record.root.updateMatrixWorld(true);let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      const measure=v=>{v.project(camera);left=Math.min(left,v.x);right=Math.max(right,v.x);bottom=Math.min(bottom,v.y);top=Math.max(top,v.y);};
      if(portrait){for(const x of [-W/2,W/2])for(const y of [-H/2,H/2])measure(point.set(x,y,12).applyMatrix4(record.root.matrixWorld));}
      else record.root.traverse(object=>{const positions=object.geometry?.attributes.position;if(positions)for(let j=0;j<positions.count;j++)measure(point.fromBufferAttribute(positions,j).applyMatrix4(object.matrixWorld));});
      target.scale*=Math.min((portrait?.91:.89)*2/(right-left),1.48/(top-bottom));
      target.position.x-=(left+right)/2*viewW/2*.9;
    }
    record.root.position.copy(saved.position);record.root.rotation.copy(saved.rotation);record.root.scale.copy(saved.scale);record.root.updateMatrixWorld(true);return target;
  }
  function setPose(record,p){record.root.position.set(p.position.x,p.position.y,p.position.z);record.root.rotation.set(p.rotation.x,p.rotation.y,p.rotation.z);record.root.scale.setScalar(p.scale);}
  function animatePose(tl,record,p,time,at){tl.to(record.root.position,{...p.position,duration:duration(time),ease:'power2.inOut'},at).to(record.root.rotation,{...p.rotation,duration:duration(time),ease:'power2.inOut'},at).to(record.root.scale,{x:p.scale,y:p.scale,z:p.scale,duration:duration(time),ease:'power2.inOut'},at);}
  function resize(){
    if(disposed)return;const width=host.clientWidth,availableHeight=host.parentElement.parentElement?.clientHeight||host.clientHeight;if(!width||!availableHeight)return;
    const heading=host.parentElement.querySelector('.archive-heading');
    const layout=archiveLayout(width,availableHeight,records.length,heading?heading.offsetTop+heading.offsetHeight:170);
    host.parentElement.style.minHeight=layout.compact?`${layout.height}px`:'';
    host.parentElement.dataset.compact=String(layout.compact);host.dataset.columns=String(layout.columns||3);
    const height=layout.compact?layout.height:host.clientHeight,signature=`${width},${height},${layout.rail}`;
    if(signature===lastSize&&!rebasePending)return;lastSize=signature;
    portrait=width/height<1.05;viewW=portrait?1120:Math.max(1200,900*width/height);viewH=viewW*height/width;
    camera.aspect=width/height;const distance=viewH/(2*Math.tan(rad(10)));camera.near=Math.max(10,distance*.1);camera.far=distance+6000;camera.position.set(0,Math.sin(rad(8))*distance,Math.cos(rad(8))*distance);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
    const ratio=Math.min(devicePixelRatio,layout.compact?1.25:2),renderSize=renderer.getSize(new THREE.Vector2());
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    if(renderSize.x!==width||renderSize.y!==height)renderer.setSize(width,height);
    css.setSize(width,height);rail.position.y=layout.compact?viewH/2-layout.rail*viewW/width:portrait?viewH*.24:viewH/2-20;rig.y=rail.position.y-18;
    host.parentElement.style.setProperty('--archive-preview-top',`${(layout.rail||20)+48}px`);
    records.forEach((record,i)=>{const p=folderPoses[i],bottom=-viewH/2+(portrait?340:450);record.original={position:{x:p[0]-720,y:bottom+p[1],z:p[2]},rotation:{x:p[3],y:p[4],z:p[5]},scale:1};
      // Reference y values are measured from the top of the 900px design frame.
      record.original.position.y+=portrait?450:450;
      if(layout.compact){
        const center=layout.centers[i];
        record.original.position.x=(center.x-width/2)*viewW/width;
        record.original.position.y=(height/2-center.y)*viewW/width;
        record.original.scale=layout.folderWidth/W*viewW/width*.94;
        record.original.rotation={x:.08,y:(i%2?-.04:.04),z:(i%2?-.035:.035)};
      }else if(portrait){
        record.original.position.x=(i%2?1:-1)*viewW*.24;
        const rows=Math.ceil(records.length/2),step=rows>3?.16:.19;
        record.original.position.y=viewH*(.10-Math.floor(i/2)*step);
        record.original.scale=1.2;
      }else if(width<=500){
        record.original.position.y=viewH*(.04-Math.floor(i/3)*.25);
        record.original.scale=.8;
      }
      if(i!==current)setPose(record,record.original);
    });
    if(current>=0){
      // Complete the current operation before rebasing its exact responsive pose.
      if(timeline)rebasePending=true;
      else if(current>=0){lastPose=pose();records[current].hinge.rotation.y=-rad(portrait?108:145);setPose(records[current],zoomed?fittedZoom(records[current]):lastPose);}
    }else rig.gripY=rig.y-75;
    if(restorePending!==null){const index=restorePending;restorePending=null;restore(index);}
    update();
  }
  function pick(i){
    current=i;phase='picking';zoomed=false;attached=false;notify();const record=records[i];
    record.root.updateMatrixWorld(true);grip.set(0,H/2,12).applyMatrix4(record.root.matrixWorld);
    const travel=.22+Math.abs(rig.x-grip.x)/1000;
    const tl=makeTimeline(()=>{phase='open';notify();});
    hooks.step?.('CRANE_TRAVEL');
    tl.to(rig,{x:grip.x,z:grip.z,duration:duration(travel),ease:'power2.inOut'});
    tl.call(()=>hooks.step?.('GRABBING'));tl.to(rig,{gripY:grip.y+22,duration:duration(.36),ease:'power2.inOut'});
    tl.to(rig,{spread:0,duration:duration(.08),onComplete:()=>{attached=true;}});
    tl.call(()=>hooks.step?.('LIFTING'));lastPose=pose();
    tl.to(record.root.position,{...lastPose.position,duration:duration(.55),ease:'power2.inOut'},'hoist');
    tl.to(record.root.scale,{x:lastPose.scale,y:lastPose.scale,z:lastPose.scale,duration:duration(.55),ease:'power2.inOut'},'hoist');
    tl.to(record.root.rotation,{x:lastPose.rotation.x,y:lastPose.rotation.y,z:rad(3),duration:duration(.55),ease:'power2.inOut'},'hoist');
    tl.to(record.root.rotation,{z:0,duration:duration(.46),ease:'sine.inOut'},`hoist+=${duration(.55)}`);
    tl.call(()=>hooks.step?.('OPENING'),[],`hoist+=${duration(.6)}`);tl.to(record.hinge.rotation,{y:-rad(portrait?108:145),duration:duration(.42),ease:'power2.inOut'},`hoist+=${duration(.6)}`);
    tl.addLabel('opening-ink',`hoist+=${duration(.78)}`);
  }
  function putBack(){
    if(current<0)return;const wasZoomed=zoomed;phase='returning';zoomed=false;notify();const record=records[current];
    const tl=makeTimeline(()=>{attached=false;current=-1;phase='idle';notify();});
    if(wasZoomed)animatePose(tl,record,lastPose,.3,0);
    hooks.step?.('CLOSING');
    tl.to(record.hinge.rotation,{y:0,duration:duration(.3),ease:'power2.inOut'});
    tl.call(()=>hooks.step?.('RETURNING'));animatePose(tl,record,record.original,.65,'return');
    tl.to(record.root.position,{y:record.original.position.y-5,duration:duration(.09),yoyo:true,repeat:1,ease:'sine.inOut'});
    tl.call(()=>{attached=false;});tl.to(rig,{spread:1,duration:duration(.1)});
    tl.to(rig,{gripY:rig.y-75,...(parkOnReturn?{x:0}:{}),z:60,duration:duration(parkOnReturn?.4:.2),ease:'power2.inOut'});
  }
  function drain(){if(disposed||busy||!fontsReady)return;if(pending!==current){if(current>=0)putBack();else if(pending>=0)pick(pending);}}
  function select(i){if(recovery)return recovery.select(i);pending=i;drain();}
  function close({park=true}={}){if(recovery)return recovery.close();parkOnReturn=park;pending=-1;drain();}
  function zoom(value){if(recovery)return recovery.zoom(value);
    if(disposed||current<0||phase!=='open')return;
    // Zoom reverses directly from its interpolated pose without a discontinuity.
    timeline?.kill();timeline=null;busy=false;zoomed=value;notify();const target=value?fittedZoom(records[current]):lastPose;
    const tl=makeTimeline();animatePose(tl,records[current],target,.55,0);
  }
  let renderedFrames=0,wasVisible=false;
  canvas.dataset.renderedFrames='0';
  function update(){
    if(presentationHeld||recovery)return;
    canvas.dataset.animationTime=String(timeline?.totalTime()??0);
    canvas.dataset.animationPhase=phase;
    if(attached&&current>=0){const r=records[current];r.root.updateMatrixWorld(true);grip.set(0,H/2,12).applyMatrix4(r.root.matrixWorld);rig.x=grip.x;rig.z=grip.z;rig.gripY=grip.y+22;}
    // Wheels stay on the rail. The cable angles toward the attached folder as
    // it comes forward, rather than pulling the trolley away from its track.
    trolley.position.set(rig.x,rig.y,28);gripper.position.set(rig.x,rig.gripY,rig.z);jawL.position.x=-9-rig.spread*5;jawR.position.x=9+rig.spread*5;
    cableStart.set(rig.x,rig.y-18,28);cableEnd.set(rig.x,rig.gripY+5,rig.z);
    const length=Math.max(1,cableStart.distanceTo(cableEnd));cable.position.copy(cableStart).add(cableEnd).multiplyScalar(.5);cable.scale.y=length;
    cable.quaternion.setFromUnitVectors(axisY,cableEnd.sub(cableStart).normalize());
    // The content is already mounted during pickup. Reveal the printed paper
    // from its free edge as the opaque cover rotates away, rather than waiting
    // for the opening timeline to finish. CSS3D cannot depth-test against WebGL.
    const angle=current>=0?Math.abs(records[current].hinge.rotation.y):0;
    const show=current>=0&&angle>.0001&&!paperSuppressed;
    paper.style.clipPath=`inset(0 0 0 ${Math.max(0,Math.cos(angle))*100}%)`;
    paper.style.visibility=show?'visible':'hidden';paper.inert=!show||phase!=='open';paper.setAttribute('aria-hidden',String(!show||phase!=='open'));
    paper.dataset.opening=String(angle);
    if(current>=0){const r=records[current];r.root.updateMatrixWorld(true);matrix.copy(r.root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0,0,12));matrix.decompose(documentSurface.position,documentSurface.quaternion,documentSurface.scale);}
    if(isRenderVisible(canvas)){
      renderer.render(scene,camera);
      canvas.dataset.renderedFrames=String(++renderedFrames);
    }
    css.render(overlay,camera);
  }
  let down=null;
  function hit(e){pointer.set(e.offsetX/canvas.clientWidth*2-1,-e.offsetY/canvas.clientHeight*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects(records.map(r=>r.root),true)[0]?.object.userData.folder;}
  function pointerDown(e){down={x:e.clientX,y:e.clientY};}
  function click(e){if(host.parentElement.querySelector('.mobile-folder-preview')||down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)return;const index=hit(e);if(index!==undefined)(hooks.select||select)(index);}
  function move(e){canvas.style.cursor=hit(e)!==undefined?'pointer':'default';}
  function highlight(i){dirty=true;records.forEach((r,j)=>{r.root.traverse(o=>{if(o.material?.emissive)o.material.emissive.setHex(i===j?0x17100b:0);});});}
  function keydown(e){if(e.key==='Escape'&&host.parentElement.contains(document.activeElement)){e.stopPropagation();if(hooks.escape)hooks.escape();else zoomed?zoom(false):close();}}
  function paperQuad(){if(recovery)return recovery.paperQuad();
    if(current<0)return null;records[current].root.updateMatrixWorld(true);
    return [[-W/2,H/2],[W/2,H/2],[W/2,-H/2],[-W/2,-H/2]].map(([x,y])=>{const p=new THREE.Vector3(x,y,12).applyMatrix4(records[current].root.matrixWorld).project(camera);return {x:(p.x+1)*host.clientWidth/2,y:(1-p.y)*host.clientHeight/2};});
  }
  function restore(index){if(recovery)return recovery.restore(index);
    if(!records[0].original){restorePending=index;return;}
    timeline?.kill();timeline=null;busy=false;current=pending=index;zoomed=index>=0;attached=index>=0;phase=index<0?'idle':'open';
    records.forEach(record=>{record.hinge.rotation.y=0;setPose(record,record.original);});
    if(index>=0){lastPose=pose();records[index].hinge.rotation.y=-rad(portrait?108:145);setPose(records[index],fittedZoom(records[index]));}
    host.dataset.animating='false';notify();update();flush();
  }
  function motionChange(){if(motion.matches)timeline?.totalProgress(1);}
  canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('click',click);canvas.addEventListener('pointermove',move);host.parentElement.addEventListener('keydown',keydown);
  motion.addEventListener('change',motionChange);observer=new ResizeObserver(resize);observer.observe(host);const heading=host.parentElement.querySelector('.archive-heading');if(heading)observer.observe(heading);
  // Load the exact preview/label faces before accepting a pickup, including
  // faces used only on the currently unmounted inside cover.
  Promise.allSettled(['24px "Archivo Black"','11px Manrope','700 9px Manrope','800 24px Manrope','italic 28px "Instrument Serif"'].map(font=>document.fonts.load(font))).then(()=>{
    if(disposed)return;records.forEach((r,i)=>r.maps.forEach((map,j)=>{const fresh=labelTexture(folders[i],!!j);map.image=fresh.image;map.needsUpdate=true;fresh.dispose();}));
    fontsReady=true;dirty=true;drain();flush();
  });
  function render(){
    if(disposed)return;
    const visible=isRenderVisible(canvas);
    canvas.dataset.renderState=visible?'visible':'hidden';
    if(visible&&!wasVisible)dirty=true;
    wasVisible=visible;
    if(dirty&&!presentationHeld){dirty=false;update();}
    raf=requestAnimationFrame(render);
  }resize();notify();render();
  canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);
  function contextLost(e){e.preventDefault();if(disposed||recovery)return;timeline?.kill();timeline=null;busy=false;pending=current;releaseInk();presentationHeld=false;css.domElement.style.visibility='hidden';recoveryPaperTransform=paper.style.transform;recovery=canvasFallback(host,paper,onState,hooks);recovery.restore(current);waiters.forEach(resolve=>resolve(true));waiters.clear();host.dataset.contextState='fallback';}
  function contextRestored(){if(disposed)return;const index=recovery?.getState().current??current;recovery?.dispose();recovery=null;paper.style.transform=recoveryPaperTransform;paper.style.opacity='';paper.style.width=`${W}px`;paper.style.height=`${H}px`;css.domElement.style.visibility='';host.dataset.contextState='restored';restore(index);dirty=true;}
  function holdPresentation(value){if(recovery)return recovery.holdPresentation(value);
    if(presentationHeld===value)return;
    presentationHeld=value;dirty=true;
    if(value)releaseInk=retainInk(paper);else {releaseInk();releaseInk=()=>{};}
  }
  function whenPresented(){if(recovery)return recovery.whenPresented();
      const before=renderedFrames;holdPresentation(false);dirty=true;
    return new Promise(resolve=>{
      function check(){
        if(disposed){resolve(false);return;}
        // A lost/offscreen WebGL surface must never strand the readable DOM.
        if(renderer.getContext().isContextLost()||!isRenderVisible(canvas)){resolve(true);return;}
        if(renderedFrames>before){requestAnimationFrame(()=>resolve(!disposed));return;}
        requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    });
  }
  return {holdPresentation,whenPresented,select,close,zoom,highlight,whenSettled,getState,paperQuad,restore,suppressPaper(value){if(recovery)return recovery.suppressPaper(value);paperSuppressed=value;dirty=true;paper.style.visibility=value?'hidden':phase==='open'?'visible':'hidden';},dispose(){holdPresentation(false);recovery?.dispose();recovery=null;disposed=true;timeline?.kill();waiters.forEach(resolve=>resolve(false));waiters.clear();cancelAnimationFrame(raf);observer.disconnect();motion.removeEventListener('change',motionChange);host.parentElement?.removeEventListener('keydown',keydown);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('click',click);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);documentSurface.removeFromParent();resources.forEach(r=>r.dispose());textures.forEach(t=>t.dispose());renderer.dispose();renderer.forceContextLoss();canvas.remove();css.domElement.remove();}};
}

// A drawn archive, not a blank screen, on devices without WebGL. The same
// keyboard controls and editable paper remain functional.
function canvasFallback(host,paper,onState,hooks={}){
  const canvas=document.createElement('canvas');canvas.className='archive-canvas';host.append(canvas);host.append(paper);paper.classList.add('folder-paper-fallback');for(const property of ['transform','clip-path','opacity'])paper.style.removeProperty(property);
  const c=canvas.getContext('2d');let current=-1,zoomed=false,boxes=[],held=false,releaseInk=()=>{};
  function notify(){onState({selected:current,phase:current<0?'idle':'open',zoomed,fallback:true});draw();}
  function draw(){if(held)return;const w=host.clientWidth,h=host.clientHeight;const ratio=Math.min(devicePixelRatio,1.25);canvas.width=w*ratio;canvas.height=h*ratio;c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);c.fillStyle='#E4E1DC';const heading=host.parentElement.querySelector('.archive-heading'),layout=archiveLayout(w,h,folders.length,heading?heading.offsetTop+heading.offsetHeight:170);host.parentElement.dataset.compact=String(layout.compact);host.parentElement.style.setProperty('--archive-preview-top',`${(layout.rail||h*.2)+48}px`);c.fillRect(0,layout.rail||h*.2,w,5);boxes=[];
    folders.forEach((f,i)=>{const portrait=w/h<1.05,columns=portrait?2:4,fw=w*(portrait?.38:.21),fh=fw*.62,x=w*.06+(i%columns)*w*(portrait?.48:.23),y=h*(portrait?.38:.62)+Math.floor(i/columns)*Math.min(fh*1.05,h*.14);const px=layout.compact?layout.centers[i].x-layout.folderWidth/2:x,py=layout.compact?layout.centers[i].y-layout.folderWidth*.62/2:y;const actualWidth=layout.compact?layout.folderWidth:fw,actualHeight=actualWidth*.62;c.save();c.translate(px,py);c.scale(actualWidth/fw,actualHeight/fh);c.rotate(folderPoses[i][5]);c.fillStyle=f.color;c.beginPath();c.roundRect(0,0,fw,fh,5);c.fill();c.fillRect(3,-8,fw*.3,12);c.fillStyle=['year3','ojt'].includes(f.id)?'#FCF6E7':'#25314B';c.font=`${Math.max(10,fw*.11)}px "Archivo Black",sans-serif`;c.fillText(f.label,fw*.07,fh*.58);c.restore();boxes.push({x:px,y:py,w:actualWidth,h:actualHeight});});
    paper.style.visibility=current>=0?'visible':'hidden';paper.inert=current<0;paper.setAttribute('aria-hidden',String(current<0));paper.style.width=zoomed?'91%':'78%';}
  const observer=new ResizeObserver(draw);observer.observe(host);const click=e=>{if(host.parentElement.querySelector('.mobile-folder-preview'))return;const i=boxes.findIndex(b=>e.offsetX>=b.x&&e.offsetX<=b.x+b.w&&e.offsetY>=b.y&&e.offsetY<=b.y+b.h);if(i>=0){if(hooks.select)hooks.select(i);else{current=i;zoomed=false;notify();}}};canvas.addEventListener('click',click);notify();
  return {holdPresentation(value){if(held===value)return;held=value;if(value)releaseInk=retainInk(paper);else {releaseInk();releaseInk=()=>{};draw();}},whenPresented(){held=false;releaseInk();releaseInk=()=>{};draw();return Promise.resolve(true);},select(i){current=i;zoomed=false;notify();},close(){current=-1;zoomed=false;notify();},zoom(value){zoomed=value;notify();},highlight(){},restore(i){current=i;zoomed=i>=0;notify();},getState(){return {current,zoomed,busy:false,phase:current<0?'idle':'open'};},whenSettled(){return Promise.resolve(true);},suppressPaper(value){paper.style.opacity=value?'0':'1';},paperQuad(){const w=paper.offsetWidth,h=paper.offsetHeight,x=(host.clientWidth-w)/2,y=host.clientHeight*.3;return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];},dispose(){releaseInk();observer.disconnect();canvas.removeEventListener('click',click);canvas.remove();paper.remove();paper.classList.remove('folder-paper-fallback');}};
}
