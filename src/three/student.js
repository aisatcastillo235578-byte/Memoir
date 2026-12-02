import * as THREE from 'three';

// The exported rest pose is at the origin; Typing contains the seated offset.
// Keep that placement outside animation weights so crossfades cannot unseat him.
export function prepareStudentAnimations(room,animations){
  const root=room.getObjectByName('Student_Root');
  const seated=animations.find(clip=>clip.name==='Typing')?.tracks.find(track=>track.name==='Student_Root.position');
  if(!root||!seated)throw new Error('Student seated pose not found');
  root.position.fromArray(seated.values);
  // MouseUse alone positions the hand pivots and desk mouse. Their exported
  // rest positions must match its first frame even after an interruption.
  for(const clip of animations){
    for(const track of clip.tracks){
      const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
      if(propertyName==='position'&&(nodeName.startsWith('Student_')||nodeName==='Mouse')&&nodeName!==root.name){
        room.getObjectByName(nodeName)?.position.fromArray(track.values);
      }
    }
  }
  room.updateMatrixWorld(true);
  return animations.map(clip=>{
    const copy=clip.clone();
    copy.tracks=copy.tracks.filter(track=>track.name!==`${root.name}.position`);
    return copy;
  });
}
