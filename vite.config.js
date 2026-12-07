import { defineConfig,loadEnv } from 'vite';
import {fileURLToPath} from 'node:url';
import {metaPolicy,productionHeaders,securityHeaders} from './config/security-headers.js';
import {createBackend} from './server/backend.mjs';
import {assertPublishableKey} from './server/supabase-config.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,root,'');
 for(const name of ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','SUPABASE_RATE_LIMIT_SECRET','SUPABASE_RATE_LIMIT_KEY','APP_ORIGIN','RESEND_API_KEY','RESEND_FROM_EMAIL'])if(!process.env[name]&&env[name])process.env[name]=env[name];
 if(process.env.VITE_SUPABASE_PUBLISHABLE_KEY)assertPublishableKey(process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
 return {
 // The portfolio has no custom client environment configuration. Opt in to
 // specific public values deliberately if one is needed; never serialize secrets.
 envPrefix:[],
 define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(env.VITE_SUPABASE_URL||process.env.VITE_SUPABASE_URL||''),'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':JSON.stringify(env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.VITE_SUPABASE_PUBLISHABLE_KEY||'')},
 server:{host:'127.0.0.1',strictPort:true,cors:false,allowedHosts:['localhost'],fs:{strict:true,allow:[root],deny:['**/.env*','**/.git/**','**/.memoir-data/**','**/server/**','**/*.{sqlite,sqlite-wal,sqlite-shm,db,crt,key,pem,pfx,p12}','**/artifacts/**','**/graphify-out/**','**/scripts/legacy/**']}},
 preview:{host:'127.0.0.1',strictPort:true,cors:false,allowedHosts:['localhost'],headers:securityHeaders},
 build:{sourcemap:false,rollupOptions:{output:{manualChunks(id){
  // Stable dependencies can stay cached when archive copy changes. Keep the
  // authored scenes and all CSS import ordering in the existing application.
  if(id.includes('/node_modules/three/'))return 'three';
  if(/\/node_modules\/(react|react-dom|scheduler)\//.test(id))return 'react';
  if(id.includes('/node_modules/gsap/'))return 'motion';
 }}}},
 plugins:[{
  name:'memoir-static-security',
  configureServer(server){
   const backend=createBackend({origin:()=>process.env.APP_ORIGIN||`http://127.0.0.1:${server.httpServer?.address()?.port||5173}`});
   server.httpServer?.on('close',backend.close);
   server.middlewares.use(async(req,res,next)=>{
    if(await backend.handle(req,res))return;
    const route=(req.url||'').split('?')[0];
    if(/^\/admin(?:\/|$)/.test(route)&&route!=='/admin/login'&&!await backend.authorized(req,res)){res.writeHead(303,{Location:'/admin/login','Cache-Control':'no-store'}).end();return;}
    next();
   });
   server.middlewares.use((req,res,next)=>{
   let path;try{path=decodeURIComponent((req.url||'/').split('?')[0]).replaceAll('\\','/');}catch{res.statusCode=400;res.end();return;}
   if(/(?:^|\/)(?:\.git|\.env[^/]*|\.memoir-data|server|artifacts|graphify-out)(?:\/|$)/i.test(path)||path.startsWith('/__open-in-editor')){res.statusCode=404;res.end();return;}
   next();
  });},
  transformIndexHtml:{order:'post',handler(html,context){return context.server?html:[{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:metaPolicy},injectTo:'head-prepend'}];}},
  generateBundle(){
   // Supported by Netlify and Cloudflare Pages. Other hosts must map these headers.
   this.emitFile({type:'asset',fileName:'_headers',source:'/*\n'+Object.entries(productionHeaders).map(([name,value])=>`  ${name}: ${value}`).join('\n')+'\n'});
  },
 }],
};});
