import React from 'react';
import {reflectionText} from '../../utils/reflection.js';

export function Reflection({blocks=[]}){
 const text=reflectionText(blocks).replace(/\s+/g,' ').trim();
 const images=Array.isArray(blocks)?blocks.filter(block=>block.type==='image'):[];
 return <div className="archive-reflection">{text&&<p>{text}</p>}{images.length>0&&<RichText blocks={images}/>}</div>;
}

// Structured text is rendered as React nodes. Stored HTML is never executed.
export default function RichText({blocks=[]}){
 return <div className="archive-rich-text">{blocks.map((block,i)=>{
  if(block.type==='heading')return <h3 key={i}>{block.text}</h3>;
  if(block.type==='paragraph')return <p key={i}>{block.text}</p>;
  if(block.type==='list')return <ul key={i}>{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>;
  if(block.type==='image'&&/^[a-f0-9]{32}$/.test(block.imageId))return <figure key={i}><img src={`/media/${block.imageId}`} alt={block.alt||''} loading="lazy"/></figure>;
  return null;
 })}</div>;
}
