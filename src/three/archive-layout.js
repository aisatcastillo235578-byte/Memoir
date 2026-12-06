// Container pixels define the compact composition; reference units belong only
// to the camera. Desktop continues to use the authored folder poses.
export function archiveLayout(width,height,count,headingBottom=170){
 const compact=width<=760||(width<=1024&&(width/height<1.05||height<600));
 if(!compact)return {compact:false,height};
 const columns=width<340?1:width<700?2:3,rows=Math.ceil(count/columns);
 const rail=Math.max(60,headingBottom+24),top=rail+84,footer=70;
 const stageHeight=Math.max(height,top+rows*76+footer);
 const step=Math.min(150,(stageHeight-top-footer)/rows);
 const folderWidth=Math.min((width-40-(columns-1)*16)/columns,(step-12)*292/200,240);
 return {compact,columns,rows,height:stageHeight,rail,top,step,folderWidth,
  centers:Array.from({length:count},(_,i)=>({x:(width-(columns-1)*(folderWidth+16))/2+(i%columns)*(folderWidth+16),y:top+step*(Math.floor(i/columns)+.5)}))};
}
