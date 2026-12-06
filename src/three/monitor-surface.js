import * as THREE from 'three';
import {CSS3DObject,CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js';
import {quadTransform} from '../utils/quad-transform.js';

// One DOM page lives on the physical screen. WebGL punches a depth-tested
// opening over it, so the student and furniture still occlude the page.
export function createMonitorSurface({host,element,size,position}){
  const renderer=new CSS3DRenderer();
  renderer.domElement.className='monitor-projection';
  Object.assign(renderer.domElement.style,{position:'absolute',inset:'0',pointerEvents:'none'});
  host.append(renderer.domElement);
  const scene=new THREE.Scene(),screen=new CSS3DObject(element);
  screen.position.copy(position);
  element.style.backfaceVisibility='hidden';element.style.userSelect='text';
  scene.add(screen);
  let detached=false,floating=false,lastCamera=null,width=1,height=1,lastPaint='';
  const presentation={value:0};
  const physicalSize=()=>{const w=Math.max(320,width/1.36);return {width:w,height:w*size.y/size.x};};
  function keepFocus(move){
    const focus=element.contains(document.activeElement)?document.activeElement:null;
    move();if(focus?.isConnected)focus.focus({preventScroll:true});
  }
  function physicalLayout(){
    const page=physicalSize();element.style.width=`${page.width}px`;element.style.height=`${page.height}px`;
    screen.scale.setScalar(size.x/page.width);
  }
  function clearTransfer(){
    lastPaint='';element.dataset.monitorExpansion='0.0000';
    element.classList.remove('monitor-transfer','monitor-overlay');
    for(const key of ['width','height','transform','radius'])element.style.removeProperty('--monitor-'+key);
    element.style.willChange='';
  }
  function attach(){
    floating=false;presentation.value=0;clearTransfer();physicalLayout();
    if(lastCamera&&!detached)keepFocus(()=>renderer.render(scene,lastCamera));
  }
  function project(camera){
    camera.updateMatrixWorld(true);
    const origin=host.getBoundingClientRect(),parent=host.parentElement.getBoundingClientRect();
    return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>{
      const point=new THREE.Vector3(position.x+x*size.x/2,position.y+y*size.y/2,position.z).project(camera);
      return {x:(point.x+1)*width/2+origin.left-parent.left,y:(1-point.y)*height/2+origin.top-parent.top};
    });
  }
  function render(camera=lastCamera){
    if(!camera||detached)return;lastCamera=camera;
    if(!floating){renderer.render(scene,camera);return;}
    // Stationary full-screen pages need no projection reads or repeated style writes.
    const t=presentation.value,signature=t===1?`${width},${height},1`:[width,height,t,...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov].join(',');
    if(signature===lastPaint)return;lastPaint=signature;
    // Reflow only during this bounded handoff, so the responsive folder canvas
    // adapts to the changing paper aspect instead of stretching a frozen image.
    const page=physicalSize(),w=THREE.MathUtils.lerp(page.width,width-16,t),h=THREE.MathUtils.lerp(page.height,height-16,t);
    const target=[{x:8,y:8},{x:width-8,y:8},{x:width-8,y:height-8},{x:8,y:height-8}];
    const points=project(camera).map((p,i)=>({x:THREE.MathUtils.lerp(p.x,target[i].x,t),y:THREE.MathUtils.lerp(p.y,target[i].y,t)}));
    element.style.setProperty('--monitor-width',`${w}px`);element.style.setProperty('--monitor-height',`${h}px`);
    element.style.setProperty('--monitor-transform',quadTransform(points,w,h));
    element.style.setProperty('--monitor-radius',`${3+9*t}px`);
    element.dataset.monitorExpansion=t.toFixed(4);
  }
  function float(){
    lastPaint='';
    detached=false;floating=true;element.classList.add('monitor-transfer');element.classList.remove('monitor-overlay');
    keepFocus(()=>{if(element.parentElement!==host.parentElement)host.parentElement.appendChild(element);render();});
  }
  return {
    resize(w,h){width=w;height=h;renderer.setSize(w,h);if(floating)render();else physicalLayout();},
    detach(value){detached=value;if(value){floating=false;presentation.value=0;clearTransfer();}else attach();},
    resume(){if(detached){detached=false;attach();}},
    get expanded(){return presentation.value>0;},
    get overlay(){return presentation.value===1;},
    snap(value,camera){lastCamera=camera;detached=false;if(value){presentation.value=1;float();element.classList.add('monitor-overlay');render();}else attach();},
    animate(tl,value,duration,at=0){
      if(!value&&!floating)return 0;
      tl.call(()=>{element.style.willChange='transform';float();},[],at);
      tl.to(presentation,{value:value?1:0,duration,ease:'power2.inOut',onUpdate:()=>render(),onComplete:()=>{
        element.style.willChange='';if(value)element.classList.add('monitor-overlay');else attach();
      }},at);
      return duration;
    },
    render,
    dispose(){screen.removeFromParent();renderer.domElement.remove();},
  };
}
