import React from 'react';

export default function RichTextEditor({label,value=[],onChange,media=[]}){
 const update=(i,block)=>onChange(value.map((item,index)=>index===i?block:item));
 const move=(i,delta)=>{const list=[...value];[list[i],list[i+delta]]=[list[i+delta],list[i]];onChange(list);};
 return <fieldset className="admin-rich-editor"><legend>{label}</legend>
  {value.map((block,i)=><div className="admin-text-block" key={i}>
   <div className="admin-block-tools"><strong>{block.type}</strong><button type="button" disabled={i===0} onClick={()=>move(i,-1)} aria-label={`Move ${label} block ${i+1} up`}>Up</button><button type="button" disabled={i===value.length-1} onClick={()=>move(i,1)} aria-label={`Move ${label} block ${i+1} down`}>Down</button><button type="button" onClick={()=>onChange(value.filter((_,j)=>j!==i))} aria-label={`Remove ${label} block ${i+1}`}>Remove</button></div>
   {block.type==='image'?<><label>Image<select aria-label="Image" value={block.imageId} onChange={e=>update(i,{...block,imageId:e.target.value})}><option value="">Choose an uploaded image</option>{media.map(m=><option key={m.id} value={m.id}>{m.id.slice(0,8)} · {m.width} × {m.height}</option>)}</select></label><label>Image description<input value={block.alt||''} onChange={e=>update(i,{...block,alt:e.target.value})} maxLength={300}/></label>{block.imageId&&<img className="admin-block-image" src={`/media/${block.imageId}`} alt={block.alt||''}/>}</>:
    <label>{block.type==='list'?'List items (one per line)':'Text'}<textarea aria-label={block.type==='list'?'List items (one per line)':'Text'} rows={block.type==='heading'?2:4} value={block.type==='list'?block.items.join('\n'):block.text} onChange={e=>update(i,block.type==='list'?{type:'list',items:e.target.value.split('\n')}:{...block,text:e.target.value})}/></label>}
  </div>)}
  <div className="admin-inline-actions">{['paragraph','heading','list','image'].map(type=><button key={type} type="button" onClick={()=>onChange([...value,type==='list'?{type,items:['']}:type==='image'?{type,imageId:'',alt:''}:{type,text:''}])}>Add {type}</button>)}</div>
 </fieldset>;
}
