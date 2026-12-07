import http from 'node:http';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createBackend} from './backend.mjs';
import {productionHeaders} from '../config/security-headers.js';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
export function startServer({port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1',directory,origin=process.env.APP_ORIGIN,production=process.env.NODE_ENV==='production'}={}){
 const backend=createBackend({directory,origin:origin||`http://${host}:${port}`,production});
 const server=http.createServer({maxHeaderSize:16384},async(req,res)=>{
  try{
   for(const [name,value]of Object.entries(productionHeaders))res.setHeader(name,value);
   if(await backend.handle(req,res))return;
   let route;try{route=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   if(route.startsWith('/admin')){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
    if(route!=='/admin/login'&&!await backend.authorized(req,res)){res.writeHead(303,{Location:'/admin/login'}).end();return;}
   }
   const asset=route==='/favicon.svg'||route.startsWith('/assets/');
   if(!asset&&route!=='/'&&!['/admin','/admin/','/admin/login','/year-1','/year-2','/year-3','/year-4','/ojt','/about','/contact','/home','/reflection'].includes(route)){res.writeHead(404).end();return;}
   const file=asset?path.resolve(root,'.'+route):path.join(root,'index.html');
   if(!file.startsWith(root)||route.includes('\\')||route.includes('\0')){res.writeHead(404).end();return;}
   const data=await readFile(file),extension=path.extname(file);
   res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.woff':'font/woff','.woff2':'font/woff2'})[extension]||'application/octet-stream');
   if(!asset)res.setHeader('Cache-Control','no-store');
   res.end(req.method==='HEAD'?undefined:data);
  }catch(error){res.statusCode=error.code==='ENOENT'?404:500;res.end('Not available.');}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
 server.on('close',backend.close);server.listen(port,host);
 return {server,backend};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {server}=startServer();server.on('listening',()=>console.log(`MEMOIR server: http://${server.address().address}:${server.address().port}`));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
}
