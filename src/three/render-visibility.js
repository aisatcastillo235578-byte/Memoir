// Opacity-zero ancestors still run RAF and submit WebGL commands. Cull only
// genuinely invisible surfaces; partial fades keep rendering at full quality.
export function isRenderVisible(element){
  if(!element.isConnected)return false;
  if(typeof element.checkVisibility==='function'){
    return element.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }
  const view=element.ownerDocument.defaultView;
  if(view.getComputedStyle(element).visibility!=='visible')return false;
  for(let node=element;node;node=node.parentElement){
    const style=view.getComputedStyle(node);
    if(style.display==='none'||Number(style.opacity)===0)return false;
  }
  return element.getClientRects().length>0;
}
