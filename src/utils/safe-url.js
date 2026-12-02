const base='https://memoir.invalid/';
// Content is currently repository-authored. Keep future edits/imports out of
// executable URL schemes, embedded credentials and ambiguous network paths.
export function safeUrl(value,{image=false}={}){
 if(typeof value!=='string'||!value.trim()||/[\u0000-\u0020\u007f\\]/.test(value))return undefined;
 if(value.startsWith('//'))return undefined;
 try{
  const url=new URL(value,base);
  if(url.username||url.password)return undefined;
  if(!['https:','http:'].includes(url.protocol))return undefined;
  if(image&&url.protocol==='http:'&&url.origin!==new URL(base).origin)return undefined;
  return value;
 }catch{return undefined;}
}
