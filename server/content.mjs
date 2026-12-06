export const chapterIds=['year-1','year-2','year-3','year-4','ojt','about'];
export const kinds=['project','memory','reflection','about'];
export class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
export const fail=(status,message)=>{throw new HttpError(status,message);};
function text(value,max=2000){if(typeof value!=='string'||value.length>max)fail(400,`Text must be at most ${max} characters.`);return value;}
export function mediaIds(value){if(!Array.isArray(value)||value.length>30||value.some(id=>typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)))fail(400,'Invalid image selection.');return [...new Set(value)];}
export function blocks(value){
 if(!Array.isArray(value)||value.length>100)fail(400,'Use at most 100 rich-text blocks.');
 return value.map(block=>{
  if(!block||typeof block!=='object')fail(400,'Invalid rich-text block.');
  if(['paragraph','heading'].includes(block.type))return {type:block.type,text:text(block.text,12000)};
  if(block.type==='list'){if(!Array.isArray(block.items)||block.items.length>50)fail(400,'Invalid list.');return {type:'list',items:block.items.map(item=>text(item,2000))};}
  if(block.type==='image')return {type:'image',imageId:mediaIds([block.imageId])[0],alt:text(block.alt||'',300)};
  fail(400,'Unsupported rich-text block.');
 });
}
export function validateContent(kind,data){
 if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Invalid content.');
 const result={title:text(data.title||'',200),images:mediaIds(data.images||[])};
 if(kind==='project'){
  result.description=text(data.description||'',20000);result.date=text(data.date||'',10);
  if(result.date&&!/^\d{4}-\d{2}-\d{2}$/.test(result.date))fail(400,'Use a valid date.');
  result.subject=text(data.subject||'',200);
  if(!Array.isArray(data.technologies||[])||(data.technologies||[]).length>30)fail(400,'Use at most 30 technologies.');
  result.technologies=(data.technologies||[]).map(item=>text(item,80));result.reflection=blocks(data.reflection||[]);
 }else result.body=blocks(data.body||[]);
 if(kind==='about'){
  result.intro=text(data.intro||'',2000);result.course=text(data.course||'',200);result.school=text(data.school||'',300);result.location=text(data.location||'',200);
  if(!Array.isArray(data.skills||[])||(data.skills||[]).length>20)fail(400,'Use at most 20 skills.');result.skills=(data.skills||[]).map(item=>text(item,100));
 }
 return result;
}
export function referencedMedia(data){return [...(data.images||[]),...(data.body||[]).filter(b=>b.type==='image').map(b=>b.imageId),...(data.reflection||[]).filter(b=>b.type==='image').map(b=>b.imageId)];}
export const picture=id=>({src:`/media/${id}`,alt:''});
export function publicRecord(entry){const data=JSON.parse(entry.published);return {...data,id:entry.id,images:data.images.map(picture)};}
