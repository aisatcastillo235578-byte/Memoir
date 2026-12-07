import assert from 'node:assert/strict';
import {archiveLayout} from '../../src/three/archive-layout.js';
for(const width of [320,360,375,390,393,414,430,768,1024,1280,1440])for(const height of [360,640,844,1024]){
 const layout=archiveLayout(width,height,7,150);
 if(!layout.compact){assert.equal(layout.height,height);continue;}
 assert.equal(layout.columns,width<340?1:width<700?2:3);
 assert(layout.height>=height);assert(layout.folderWidth*180/292>=44,'Folder touch face remains usable');
 for(const point of layout.centers){assert(point.x-layout.folderWidth/2>=0);assert(point.x+layout.folderWidth/2<=width);assert(point.y-layout.folderWidth*.7/2>layout.rail+30);assert(point.y+layout.folderWidth*.7/2<layout.height-40);}
}
assert.equal(archiveLayout(1440,900,7).compact,false,'Authored desktop composition remains in use');
console.log('PASS compact archive layout: all viewport sizes, reserved rail clearance, face touch size, safe bounds, unchanged desktop path.');
