// Maps an untransformed element onto the four projected corners of the paper.
// The projective terms preserve perspective, including inside the live monitor.
export function quadTransform(points,width,height){
  const uv=[[0,0],[1,0],[1,1],[0,1]],rows=[];
  points.forEach(({x,y},i)=>{const [u,v]=uv[i];rows.push([u,v,1,0,0,0,-u*x,-v*x,x],[0,0,0,u,v,1,-u*y,-v*y,y]);});
  for(let col=0;col<8;col++){
    let pivot=col;for(let r=col+1;r<8;r++)if(Math.abs(rows[r][col])>Math.abs(rows[pivot][col]))pivot=r;
    [rows[col],rows[pivot]]=[rows[pivot],rows[col]];const divisor=rows[col][col];
    if(Math.abs(divisor)<1e-9)return 'none';
    for(let j=col;j<9;j++)rows[col][j]/=divisor;
    for(let r=0;r<8;r++)if(r!==col){const factor=rows[r][col];for(let j=col;j<9;j++)rows[r][j]-=factor*rows[col][j];}
  }
  const [a,b,c,d,e,f,g,h]=rows.map(row=>row[8]);
  return `matrix3d(${a/width},${d/width},0,${g/width},${b/height},${e/height},0,${h/height},0,0,1,0,${c},${f},0,1)`;
}

