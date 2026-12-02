import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {prepareStudentAnimations} from '../../src/three/student.js';

const loader=new GLTFLoader();
loader.register(()=>({name:'POSE_CHECK',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
const bytes=fs.readFileSync('public/assets/models/room.glb');
const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const clips=prepareStudentAnimations(scene,animations),root=scene.getObjectByName('Student_Root');
const anchor=root.position.clone(),seat=new THREE.Box3().setFromObject(scene.getObjectByName('Chair_seat'));
const hips=new THREE.Box3().setFromObject(scene.getObjectByName('Student_|_hips'));
assert.ok(Math.abs(anchor.x-seat.getCenter(new THREE.Vector3()).x)<.01,'Student must be centered on the chair');
assert.ok(hips.intersectsBox(seat),'Student hips must rest on the chair seat');
assert.ok(new THREE.Box3().setFromObject(root).min.y>=-.005,'Feet must stay above the floor');
const hand=scene.getObjectByName('Student_Right_Hand_Pivot'),handRest=hand.position.clone();
const deskMouse=scene.getObjectByName('Mouse'),mouseRest=deskMouse.position.clone();
assert.ok(mouseRest.y>1,'Mouse must rest on the desk instead of the floor');
assert.ok(handRest.y>.5&&handRest.z<-.8,'Resting right hand must stay at the keyboard');
const mixer=new THREE.AnimationMixer(scene);
const typing=mixer.clipAction(clips.find(c=>c.name==='Typing')).play();
const mouse=mixer.clipAction(clips.find(c=>c.name==='MouseUse'));
function seated(){scene.updateMatrixWorld(true);assert.ok(root.position.distanceTo(anchor)<1e-7,'Animation weights or cancellation moved the seated root');}
// Simulate ordinary typing, mouse crossfades, chapter interruption and replay.
for(let run=0;run<8;run++){
 typing.reset().play();mouse.reset().play();
 for(let frame=0;frame<=120;frame++){
  const progress=frame/120,weight=Math.sin(progress*Math.PI);
  typing.setEffectiveWeight(1-weight);mouse.setEffectiveWeight(weight);
  mixer.update(1/60);seated();
  if(frame===run*11){mouse.stop();typing.setEffectiveWeight(1);mixer.update(0);seated();mouse.reset().play();}
 }
 mouse.stop();typing.stop();mixer.update(0);seated();
 assert.ok(hand.position.distanceTo(handRest)<1e-7,'Stopping a gesture must restore the keyboard hand pose');
 assert.ok(deskMouse.position.distanceTo(mouseRest)<1e-7,'Stopping a gesture must leave the mouse on the desk');
}
console.log('PASS: student seated on chair before animation, feet above floor, stable placement through crossfades/interruptions/replay, correct resting hand');
