export async function request(path,{method='GET',data,csrf,body,contentType,uploadType}={}){
 let response,value;
 try{response=await fetch('/api/admin/'+path,{method,credentials:'same-origin',cache:'no-store',headers:{...(data?{'Content-Type':'application/json'}:{}),...(contentType?{'Content-Type':contentType}:{}),...(uploadType?{'X-Memoir-Upload-Type':uploadType}:{}),...(csrf?{'X-CSRF-Token':csrf}:{})},body:data?JSON.stringify(data):body});value=await response.json();}
 catch{throw new Error('The archive service is unavailable. Please try again.');}
 if(!response.ok){const error=new Error(value.error||'Request failed.');error.status=response.status;throw error;}return value;
}
