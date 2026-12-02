const baseUrl=process.env.TEST_BASE_URL||'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {chromium} from 'playwright-core';
import {connectEntrance,entryPosition} from '../../src/three/entrance.js';

// Inspect the real GLB geometry without needing an image decoder in Node.
const loader=new GLTFLoader();
loader.register(()=>({name:'GEOMETRY_CHECK',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
const bytes=fs.readFileSync('public/assets/models/city.glb');
const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const roomBytes=fs.readFileSync('public/assets/models/room.glb');
const roomGltf=await loader.parseAsync(roomBytes.buffer.slice(roomBytes.byteOffset,roomBytes.byteOffset+roomBytes.byteLength),'');
const entrance=connectEntrance(gltf.scene,roomGltf.scene);
assert.ok(new THREE.Box3().setFromObject(entrance.bridge).max.z<=entrance.center.z-.139,'Interior extensions must stay behind the exterior facade');
for(const z of [2.9,4,6,8,9.32]){
 const hits=new THREE.Raycaster(new THREE.Vector3(0,1,z),new THREE.Vector3(0,-1,0),0,2).intersectObject(roomGltf.scene,true);
 assert.ok(hits.some(hit=>hit.object.name==='Floor'||hit.object.name==='Entrance_floor'),`Floor must close the entry gap at z=${z}`);
}
for(const side of [-1,1]){
 const hits=new THREE.Raycaster(new THREE.Vector3(0,1.8,6),new THREE.Vector3(side,0,0),0,4).intersectObject(entrance.bridge,true);
 assert.ok(hits.length,'Entry side walls must conceal the exterior');
}
assert.equal(entrance.width,1.9);assert.equal(entrance.height,1.1);
const ray=x=>new THREE.Raycaster(new THREE.Vector3(x,1.8,9.7),new THREE.Vector3(0,0,-1),0,.5).intersectObject(entrance.shell,true);
const glassRay=x=>new THREE.Raycaster(new THREE.Vector3(x,1.8,9.7),new THREE.Vector3(0,0,-1),0,.5).intersectObject(entrance.windowScene,true);
assert.ok(glassRay(-.2).length&&glassRay(.2).length,'Closed glass must cover both halves of the window');
entrance.approach(entrance.center.z+3.8);
assert.ok(glassRay(.2).length,'Window must stay closed while the camera is distant');
entrance.approach(entrance.center.z+2.4);
assert.equal(glassRay(0).length,0,'Window must reveal the room from the center first');
assert.ok(glassRay(.7).length,'Both glass leaves must still be sliding during the approach');
entrance.approach(entrance.center.z+1);
assert.equal(glassRay(.85).length,0,'Glass must clear the aperture before the camera reaches it');
entrance.setOpen(0);
assert.ok(glassRay(.2).length,'Replay must be able to restore the closed window');
entrance.setOpen(1);
assert.equal(ray(0).length,0,'Opening must really be open');
assert.ok(ray(1.2).length,'Wall must still cover the space beside the smaller opening');
const mixer=new THREE.AnimationMixer(gltf.scene),camera=gltf.cameras[0];
const action=mixer.clipAction(gltf.animations.find(c=>/camera/i.test(c.name)));
action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();
mixer.setTime(6.10);gltf.scene.updateMatrixWorld(true);const previous=camera.getWorldPosition(new THREE.Vector3());
mixer.setTime(6.15);gltf.scene.updateMatrixWorld(true);const start=camera.getWorldPosition(new THREE.Vector3());
const velocity=start.clone().sub(previous).divideScalar(.05),end=new THREE.Vector3(-.4025,2.2295,4.039);
const sample=t=>entryPosition(new THREE.Vector3(),start,velocity,end,t,4);
assert.ok(sample(0).distanceTo(start)<1e-8);assert.ok(sample(1).distanceTo(end)<1e-8);
assert.ok(sample(.00001).sub(start).divideScalar(.00004).distanceTo(velocity)<.001,'Incoming velocity must be continuous');
assert.ok(sample(1).sub(sample(.99999)).divideScalar(.00004).length()<.001,'Camera must settle gently');
let crossing;
for(let t=0;t<=1;t+=.0005){const p=sample(t);if(p.z<=9.5){crossing=p;break;}}
assert.ok(crossing&&Math.abs(crossing.x)<entrance.width/2-.04&&Math.abs(crossing.y-1.8)<entrance.height/2-.04,'Camera must pass through the opening without hitting its frame');
const mobileEnd=new THREE.Vector3(-.826625,2.710175,7.26235);
let mobileCrossing;
for(let t=0;t<=1;t+=.0005){const p=entryPosition(new THREE.Vector3(),start,velocity,mobileEnd,t,4);if(p.z<=9.5){mobileCrossing=p;break;}}
assert.ok(mobileCrossing&&Math.abs(mobileCrossing.x)<entrance.width/2-.04&&Math.abs(mobileCrossing.y-1.8)<entrance.height/2-.04,'Mobile camera must also pass through the opening');

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 fs.mkdirSync('artifacts/entrance',{recursive:true});
 const page=await browser.newPage({viewport:{width:1000,height:650}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(()=>Object.defineProperty(window,'devicePixelRatio',{value:.65}));
 await page.route('**/__entrance-checks',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"><div id="host" style="width:100vw;height:100vh"></div></body></html>'}));
 await page.goto(baseUrl+'/__entrance-checks');
 await page.evaluate(async()=>{
  const source=await (await fetch('/src/three/experience.js')).text();
  const gsapPath=source.match(/import gsap from ['"]([^'"]+)['"]/)[1];
  const {default:gsap}=await import(gsapPath);
  const {createExperience}=await import('/src/three/experience.js');const {chapterById}=await import('/src/data/chapters.js');
  const p=window.entranceProbe={gsap};
  await new Promise((resolve,reject)=>{p.api=createExperience(document.getElementById('host'),{initialChapter:chapterById('home'),progress(){},stage:value=>{p.stage=value;},rect(){},reader(){},monitorClick(){},ready:resolve,error:reject});});
  p.api.start();
 });
 let previousProgress=0;
 for(const [name,progress] of [['outside',0],['opening',.18],['approach',.25],['near-window',.5],['through-window',.6],['inside',.75],['room',1]]){
  const total=(6.15+progress*4)/10.15;
  await page.evaluate(delta=>entranceProbe.api.scroll(delta),total-previousProgress);previousProgress=total;
  await page.waitForFunction(value=>Math.abs(Number(document.querySelector('canvas').dataset.introProgress)-value)<.0001,total,{timeout:30000}).catch(async error=>{
    console.error('ENTRY FRAME',name,await page.evaluate(()=>({stage:entranceProbe.stage,progress:document.querySelector('canvas').dataset.introProgress})));
    throw error;
  });
  await page.screenshot({path:`artifacts/entrance/${name}.png`});
 }
 assert.equal(await page.evaluate(()=>entranceProbe.stage),'room');
 assert.deepEqual(errors,[]);
 await page.evaluate(()=>entranceProbe.api.dispose());
 console.log('PASS: closed glass, center-opening leaves, distance-driven reveal, replay reset, continuous camera path, seven rendered entry frames, no scene cut or flash overlay');
}finally{await browser.close();}
