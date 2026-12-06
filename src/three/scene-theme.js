import * as THREE from 'three';
import {wallClockTo} from '../utils/animation-clock.js';

const DURATION = 4;
const PALETTE = {
  'city | navy facade': '#a7afba',
  'city | slate facade': '#a6a49e',
  'city | lavender facade': '#b9adb2',
  'city | hero wall': '#bcac9e',
  'city | roof': '#626d79',
  'city | pavement': '#a9a8a4',
};
const color = value => new THREE.Color(value);
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

export function sunlightDirection(progress, target = new THREE.Vector3()){
  const altitude = THREE.MathUtils.degToRad(lerp(-6, 53, progress));
  const heading = THREE.MathUtils.degToRad(lerp(-132, -74, progress));
  return target.set(Math.cos(altitude)*Math.cos(heading), Math.sin(altitude), Math.cos(altitude)*Math.sin(heading));
}

function installSky(material, uniforms){
  const previous = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    previous.call(material, shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 daylightSkyDirection;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ndaylightSkyDirection = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 daylightSkyDirection;\nuniform float skyBlend;\nuniform float daylight;\nuniform vec3 sunDirection;\nuniform vec3 warmHorizon;\nuniform vec3 dayHorizon;\nuniform vec3 zenith;')
      .replace('#include <opaque_fragment>', `
        vec3 direction = normalize(daylightSkyDirection);
        vec3 horizon = mix(warmHorizon, dayHorizon, daylight);
        vec3 sky = mix(horizon, zenith, smoothstep(0.01, 0.8, direction.y));
        float angle = dot(direction, sunDirection);
        sky += vec3(1.0, 0.42, 0.12) * pow(max(0.0, angle), 50.0) * (1.0 - daylight) * 0.45;
        sky += vec3(3.6, 2.6, 1.4) * smoothstep(0.9997, 0.99983, angle);
        outgoingLight = mix(outgoingLight, sky, skyBlend);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => cacheKey + '-sunrise-sky';
  material.needsUpdate = true;
}

// A quiet sky reflection on the existing panes, without adding geometry or
// replacing the entrance clipping shader installed by connectEntrance().
function installReflection(material, daylight){
  const previous=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
    previous.call(material,shader);
    shader.uniforms.windowDaylight=daylight;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform float windowDaylight;')
      .replace('#include <opaque_fragment>',`
        float skyReflection = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += vec3(0.20, 0.31, 0.40) * (0.08 + skyReflection * 0.32) * windowDaylight;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>cacheKey+'-daylight-reflection';
  material.needsUpdate=true;
}

export function createSceneTheme({city, room, glass, renderer, onUpdate = () => {}}){
  const state = {progress:0};
  const direction = new THREE.Vector3();
  const uniforms = {
    skyBlend:{value:0}, daylight:{value:0}, sunDirection:{value:direction},
    warmHorizon:{value:color('#f6a075')}, dayHorizon:{value:color('#c1dff1')},
    zenith:{value:color('#527fb9')},
  };
  const nightSky = city.background.clone(), daySky = color('#bfdcf0');
  const warm = color('#ffae73'), directDay = color('#fff2dc');
  const dayAmbient = color('#d7edff'), dayGround = color('#a69c83');
  const lights = [], materials = [], seen = new Set();

  for(const scene of [city, room, glass]) scene.traverse(object => {
    if(object.isLight){
      const dayIntensity = object.isPointLight ? object.intensity*.08 :
        object.isHemisphereLight ? (scene===city ? 3.2 : 2.7) : object.intensity*.21;
      lights.push({object, intensity:object.intensity,color:object.color.clone(),
        dayIntensity, ground:object.groundColor?.clone()});
    }
    if(!object.isMesh)return;
    if(scene===city){
      const name = object.name.toLowerCase();
      object.receiveShadow = !name.includes('sky_dome');
      object.castShadow = /facade|hero_wall|roof|traffic.*car|distant_skyline|^entrance_|^building_/.test(name);
    }
    const entrancePane = object.name === 'Entrance_glass_pane';
    for(const material of Array.isArray(object.material) ? object.material : [object.material]){
      if(seen.has(material) || !material.color)continue;
      seen.add(material);
      const name = material.name.toLowerCase();
      if(name.includes('smooth dusk sky'))installSky(material, uniforms);
      const window = scene===city && /window|dark glass|soft ivory|hero glow/.test(name);
      const lamp = /lamp glow|headlights|tail lights/.test(name);
      const roomSky = name==='dusk blue';
      const daytimeColor = entrancePane ? '#dceef9' : window ? '#8daebe' : roomSky ? '#b6d9ee' : PALETTE[name];
      if(!daytimeColor && !lamp)continue;
      if(window && material.isMeshStandardMaterial)installReflection(material,uniforms.daylight);
      if(entrancePane){material.transparent=true;material.depthWrite=false;material.needsUpdate=true;}
      materials.push({
        material, base:material.color.clone(), daytime:daytimeColor && color(daytimeColor),
        emission:material.emissiveIntensity, roughness:material.roughness, metalness:material.metalness, opacity:material.opacity,
        window, lamp, entrancePane, roomSky,
      });
    }
  });

  const sun = new THREE.DirectionalLight(directDay,0);
  sun.name = 'Sunrise Sun';
  sun.visible=false;
  sun.castShadow = true;
  // World coordinates of this workspace's city streets after entrance alignment.
  sun.target.position.set(0,-4,8);
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-78,right:78,top:72,bottom:-72,near:.5,far:240});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.075;
  sun.shadow.bias=-.0002;
  sun.shadow.radius=2;
  city.add(sun,sun.target);
  const roomSun = new THREE.DirectionalLight(directDay,0);
  roomSun.visible=false;
  room.add(roomSun);
  if(renderer.shadowMap){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFShadowMap;
  }

  let tween,disposed=false;
  function apply(){
    const progress=state.progress;
    const day=smooth(progress,.14,1);
    const rise=smooth(progress,.07,.43);
    const fading=smooth(progress,.08,.78);
    sunlightDirection(progress,direction);
    uniforms.skyBlend.value=smooth(progress,0,.93);
    uniforms.daylight.value=day;
    city.background.copy(nightSky).lerp(daySky,day);
    sun.position.copy(sun.target.position).addScaledVector(direction,95);
    sun.color.copy(warm).lerp(directDay,day);
    sun.intensity=2.6*rise;
    sun.visible=roomSun.visible=rise>0;
    sun.shadow.autoUpdate=sun.intensity>0;
    sun.shadow.needsUpdate=true;
    roomSun.position.copy(direction).multiplyScalar(8);
    roomSun.color.copy(sun.color);
    roomSun.intensity=.72*rise;
    for(const item of lights){
      item.object.intensity=lerp(item.intensity,item.dayIntensity,day);
      item.object.color.copy(item.color).lerp(item.ground ? dayAmbient : directDay,day);
      if(item.ground)item.object.groundColor.copy(item.ground).lerp(dayGround,day);
    }
    for(const item of materials){
      const {material,base,daytime,emission,roughness,metalness,opacity,window,lamp,entrancePane,roomSky}=item;
      if(daytime)material.color.copy(base).lerp(daytime,day);
      if(window||lamp)material.emissiveIntensity=emission*(1-fading);
      if(roomSky)material.emissiveIntensity=lerp(emission,.65,day);
      if(window||entrancePane){
        material.roughness=lerp(roughness,.17,day);
        material.metalness=lerp(metalness,.21,day);
      }
      if(entrancePane){
        material.opacity=lerp(opacity,.16,day);
      }
    }
    renderer.toneMappingExposure=lerp(1.04,1.12,day);
    onUpdate(progress);
  }
  return {
    // Compile both light configurations while the experience is still loading.
    // Night then avoids the daylight shadow sampling cost, and the first sunrise
    // can reuse its programs rather than compiling during the animation.
    async prepare(camera){
      for(const visible of [true,false]){
        if(disposed)return;
        sun.visible=roomSun.visible=visible;
        for(const scene of [city,room,glass]){
          if(disposed)return;
          if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
          else renderer.compile(scene,camera);
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
      }
    },
    set(mode,immediate=false){
      if(disposed)return;
      tween?.kill();
      const progress=mode==='day'?1:0;
      if(immediate || state.progress===progress){state.progress=progress;apply();return;}
      tween=wallClockTo(state,{progress,duration:DURATION*Math.abs(progress-state.progress),ease:'none',onUpdate:apply});
    },
    dispose(){disposed=true;tween?.kill();sun.removeFromParent();sun.target.removeFromParent();roomSun.removeFromParent();sun.shadow.dispose();},
  };
}
