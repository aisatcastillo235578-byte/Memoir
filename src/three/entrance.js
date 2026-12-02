import * as THREE from 'three';

// The exterior opening and the room share world coordinates. Nothing is faded
// or swapped when the camera crosses the facade.
export function connectEntrance(city,room){
  let wall,trim,glow;
  city.traverse(object=>{
    const name=object.name.replaceAll('_',' ');
    if(name==='City | hero wall')wall=object;
    if(name==='City | hero warm trim')trim=object;
    if(name==='City | hero glow')glow=object;
  });
  if(!wall||!trim||!glow)throw new Error('City entrance meshes not found');
  city.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(wall);
  const oldOpening=new THREE.Box3().setFromObject(glow);
  const center=oldOpening.getCenter(new THREE.Vector3());
  const width=1.9,height=1.1,front=bounds.max.z;
  // Keep the existing room composition and move the exterior around it.
  const portalZ=9.5;
  // The room model ends well behind the exterior facade. Close that space
  // with matching floorboards and walls instead of exposing the city below.
  const bridge=room?bridgeRoom(room,portalZ):null;
  city.position.set(-center.x,1.8-center.y,portalZ-front);
  const back=Math.min(bounds.min.z,-3.25-city.position.z);
  const shell=new THREE.Group();shell.name='City_entrance_shell';
  const part=(name,w,h,d,x,y,z,material)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.name=name;mesh.position.set(x,y,z);shell.add(mesh);return mesh;
  };
  const left=center.x-width/2,right=center.x+width/2;
  const bottom=center.y-height/2,top=center.y+height/2;
  const depth=front-back,wallHeight=bounds.max.y-bounds.min.y;
  const middleY=(bounds.min.y+bounds.max.y)/2;
  const facade=.16,material=wall.material;
  part('Entrance_left',left-bounds.min.x,wallHeight,facade,(bounds.min.x+left)/2,middleY,front-facade/2,material);
  part('Entrance_right',bounds.max.x-right,wallHeight,facade,(bounds.max.x+right)/2,middleY,front-facade/2,material);
  part('Entrance_below',width,bottom-bounds.min.y,facade,center.x,(bottom+bounds.min.y)/2,front-facade/2,material);
  part('Entrance_above',width,bounds.max.y-top,facade,center.x,(top+bounds.max.y)/2,front-facade/2,material);
  part('Building_left',facade,wallHeight,depth,bounds.min.x+facade/2,middleY,(front+back)/2,material);
  part('Building_right',facade,wallHeight,depth,bounds.max.x-facade/2,middleY,(front+back)/2,material);
  part('Building_back',bounds.max.x-bounds.min.x,wallHeight,facade,center.x,middleY,back+facade/2,material);
  part('Building_roof',bounds.max.x-bounds.min.x,facade,depth,center.x,bounds.max.y-facade/2,(front+back)/2,material);
  const edge=.065;
  part('Entrance_frame_left',edge,height+edge*2,.1,left-edge/2,center.y,front+.04,trim.material);
  part('Entrance_frame_right',edge,height+edge*2,.1,right+edge/2,center.y,front+.04,trim.material);
  part('Entrance_frame_top',width,edge,.1,center.x,top+edge/2,front+.04,trim.material);
  part('Entrance_frame_bottom',width,edge,.1,center.x,bottom-edge/2,front+.04,trim.material);
  // Pocket-sliding leaves meet at the center and disappear behind the facade.
  // Render the tinted panes after the exterior and room, with shared depth.
  const windowScene=new THREE.Scene();windowScene.name='Entrance_glass';
  windowScene.position.copy(city.position);
  windowScene.add(new THREE.HemisphereLight(0xa7b8ff,0x57483d,1.1));
  const light=new THREE.DirectionalLight(0xffb887,1.1);light.position.set(2,5,4);windowScene.add(light);
  const glass=new THREE.MeshPhysicalMaterial({color:0x172b42,roughness:.18,metalness:.25,clearcoat:.8,clearcoatRoughness:.12,side:THREE.DoubleSide});
  const reflection=new THREE.MeshBasicMaterial({color:0xe0eff7,transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide});
  const leaves=[-1,1].map(side=>{
    const leaf=new THREE.Group();leaf.position.set(center.x+side*width/4,center.y,front-.035);windowScene.add(leaf);
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(width/2,height),glass);pane.name='Entrance_glass_pane';leaf.add(pane);
    for(const x of [-width/4+.013,width/4-.013]){
      const stile=new THREE.Mesh(new THREE.BoxGeometry(.026,height,.025),trim.material);stile.position.set(x,0,.006);leaf.add(stile);
    }
    for(const y of [-height/2+.013,height/2-.013]){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(width/2,.026,.025),trim.material);rail.position.set(0,y,.006);leaf.add(rail);
    }
    const glint=new THREE.Mesh(new THREE.PlaneGeometry(.032,height*.65),reflection);
    glint.position.set(-side*.12,0,.015);glint.rotation.z=-.3;leaf.add(glint);
    return leaf;
  });
  const setOpen=value=>{
    const progress=THREE.MathUtils.clamp(value,0,1);
    leaves.forEach((leaf,index)=>{const side=index===0?-1:1;leaf.position.x=center.x+side*(width/4+progress*(width/2+.04));});
    windowScene.updateMatrixWorld(true);
  };
  const approach=z=>setOpen(1-THREE.MathUtils.smoothstep(z-portalZ,1,3.8));
  setOpen(0);
  wall.visible=false;trim.visible=false;glow.visible=false;
  city.add(shell);
  // Translate the asset, not its lights: lighting direction must stay unchanged.
  const placement=new THREE.Group();placement.name='City_exterior_placement';
  placement.position.copy(city.position);city.position.set(0,0,0);
  for(const child of [...city.children])placement.add(child);
  city.add(placement);city.updateMatrixWorld(true);
  // The city asset batches windows from every building into shared meshes.
  // Remove their fragments inside this room and its opening; otherwise the
  // old rear-facade windows and roof show up floating across the monitor.
  const interiorMin=new THREE.Vector3(bounds.min.x+.08,-.25,-3.2);
  const interiorMax=new THREE.Vector3(bounds.max.x-.08,bounds.max.y+placement.position.y-.08,portalZ-.04);
  const openingMin=new THREE.Vector3(-width/2-.28,1.8-height/2-.22,portalZ-.3);
  const openingMax=new THREE.Vector3(width/2+.28,1.8+height/2+.22,portalZ+.7);
  const cutBounds=new THREE.Box3(interiorMin,interiorMax),copies=new Map();
  const cutMaterial=original=>{
    if(copies.has(original))return copies.get(original);
    const copy=original.clone();
    copy.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{entranceInnerMin:{value:interiorMin},entranceInnerMax:{value:interiorMax},entranceOpenMin:{value:openingMin},entranceOpenMax:{value:openingMax}});
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vEntranceWorld;')
        .replace('#include <project_vertex>','#include <project_vertex>\nvEntranceWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vEntranceWorld;
uniform vec3 entranceInnerMin, entranceInnerMax, entranceOpenMin, entranceOpenMax;`)
        .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
if ((all(greaterThan(vEntranceWorld, entranceInnerMin)) && all(lessThan(vEntranceWorld, entranceInnerMax))) ||
    (all(greaterThan(vEntranceWorld, entranceOpenMin)) && all(lessThan(vEntranceWorld, entranceOpenMax)))) discard;`);
    };
    copy.customProgramCacheKey=()=>original.customProgramCacheKey()+'-entrance-cut-v1';
    copies.set(original,copy);return copy;
  };
  for(const object of placement.children){
    if(!object.isMesh||!object.visible||/backdrop/i.test(object.name))continue;
    if(new THREE.Box3().setFromObject(object).intersectsBox(cutBounds)){
      object.material=Array.isArray(object.material)?object.material.map(cutMaterial):cutMaterial(object.material);
    }
  }
  return {shell,bridge,windowScene,leaves,setOpen,approach,width,height,center:new THREE.Vector3(0,1.8,portalZ)};
}

function bridgeRoom(room,portalZ){
  room.updateMatrixWorld(true);
  const bridge=new THREE.Group();bridge.name='Entrance_room_bridge';
  const extend=(source,name)=>{
    const bounds=new THREE.Box3().setFromObject(source),size=bounds.getSize(new THREE.Vector3());
    // End inside the facade's thickness, overlapping its inner face by .02.
    // Extending beyond the outer face exposes floor ledges and wall end caps.
    const start=bounds.max.z-.04,end=portalZ-.14;
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(size.x,size.y,end-start),source.material);
    mesh.name=name;mesh.position.set((bounds.min.x+bounds.max.x)/2,(bounds.min.y+bounds.max.y)/2,(start+end)/2);
    bridge.add(mesh);return mesh;
  };
  const floor=room.getObjectByName('Floor');
  if(!floor)throw new Error('Room floor not found');
  extend(floor,'Entrance_floor');
  room.traverse(object=>{
    if(object.isMesh&&/^Floor_seam_/.test(object.name))extend(object,`Entrance_${object.name}`);
  });
  for(const name of ['Right_wall','Right_wall002']){
    const wall=room.getObjectByName(name);if(wall)extend(wall,`Entrance_${name}`);
  }
  room.add(bridge);room.updateMatrixWorld(true);return bridge;
}

// A Hermite approach preserves the incoming flight's velocity and comes to
// rest at the existing room view, without a pause or a camera-position jump.
export function entryPosition(out,start,velocity,end,progress,duration){
  const t=progress,t2=t*t,t3=t2*t;
  return out.copy(start).multiplyScalar(2*t3-3*t2+1)
    .addScaledVector(velocity,(t3-2*t2+t)*duration)
    .addScaledVector(end,-2*t3+3*t2);
}
