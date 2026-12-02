import { defineConfig } from 'vite';
import {fileURLToPath} from 'node:url';
import {metaPolicy,productionHeaders,securityHeaders} from './config/security-headers.js';

const root=fileURLToPath(new URL('.',import.meta.url));
export default defineConfig({
 // The portfolio has no custom client environment configuration. Opt in to
 // specific public values deliberately if one is needed; never serialize secrets.
 envPrefix:[],
 server:{host:'127.0.0.1',strictPort:true,cors:false,allowedHosts:['localhost'],fs:{strict:true,allow:[root],deny:['**/.env*','**/.git/**','**/*.{crt,key,pem,pfx,p12}','**/artifacts/**','**/graphify-out/**','**/scripts/legacy/**']}},
 preview:{host:'127.0.0.1',strictPort:true,cors:false,allowedHosts:['localhost'],headers:securityHeaders},
 build:{sourcemap:false},
 plugins:[{
  name:'memoir-static-security',
  configureServer(server){server.middlewares.use((req,res,next)=>{
   let path;try{path=decodeURIComponent((req.url||'/').split('?')[0]).replaceAll('\\','/');}catch{res.statusCode=400;res.end();return;}
   if(/(?:^|\/)(?:\.git|\.env[^/]*|artifacts|graphify-out)(?:\/|$)/i.test(path)||path.startsWith('/__open-in-editor')){res.statusCode=404;res.end();return;}
   next();
  });},
  transformIndexHtml:{order:'post',handler(html,context){return context.server?html:[{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:metaPolicy},injectTo:'head-prepend'}];}},
  generateBundle(){
   // Supported by Netlify and Cloudflare Pages. Other hosts must map these headers.
   this.emitFile({type:'asset',fileName:'_headers',source:'/*\n'+Object.entries(productionHeaders).map(([name,value])=>`  ${name}: ${value}`).join('\n')+'\n'});
  },
 }],
});
