import assert from 'node:assert/strict';
import {quadTransform} from '../../src/utils/quad-transform.js';
for(const quad of [
 [{x:0,y:0},{x:900,y:0},{x:900,y:600},{x:0,y:600}],
 [{x:134,y:70},{x:497,y:82},{x:510,y:322},{x:125,y:305}],
 [{x:-20,y:90},{x:300,y:10},{x:420,y:270},{x:10,y:390}],
]){
 const matrix=quadTransform(quad,900,600).slice(9,-1).split(',').map(Number);
 [[0,0],[900,0],[900,600],[0,600]].forEach(([x,y],i)=>{
  const w=matrix[3]*x+matrix[7]*y+matrix[15];
  assert(Math.abs((matrix[0]*x+matrix[4]*y+matrix[12])/w-quad[i].x)<1e-6);
  assert(Math.abs((matrix[1]*x+matrix[5]*y+matrix[13])/w-quad[i].y)<1e-6);
 });
}
console.log('PASS: shared-paper projective transform matches all four corners, including perspective and rotation');
