import * as THREE from 'three';
import {CSS3DObject,CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js';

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
  let detached=false;
  return {
    resize(width,height){
      renderer.setSize(width,height);
      const pageWidth=Math.max(320,width/1.36);
      element.style.width=`${pageWidth}px`;
      element.style.height=`${pageWidth*size.y/size.x}px`;
      screen.scale.setScalar(size.x/pageWidth);
    },
    detach(value){detached=value;},
    render(camera){if(!detached)renderer.render(scene,camera);},
    dispose(){screen.removeFromParent();renderer.domElement.remove();},
  };
}
