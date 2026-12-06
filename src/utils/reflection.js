// Read legacy headings/lists as text without changing stored content.
export function reflectionText(value){
 if(typeof value==='string')return value;
 if(Array.isArray(value))return value.map(reflectionText).filter(Boolean).join('\n\n');
 if(!value||value.type==='image')return '';
 if(value.type==='list')return (value.items||[]).join('\n');
 return value.text??reflectionText(value.body);
}

export function reflectionBlocks(text,previous=[]){
 return [...(text?[{type:'paragraph',text}]:[]),...(Array.isArray(previous)?previous.filter(block=>block.type==='image'):[])];
}
