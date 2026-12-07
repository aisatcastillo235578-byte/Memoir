import {createSupabaseBackend} from '../server/supabase-api.mjs';
import {deploymentOrigin} from '../server/deployment-origin.mjs';
let backend;
export default async function handler(req,res){
 try{backend||=createSupabaseBackend({production:true,origin:deploymentOrigin()});if(!await backend.handle(req,res)){res.writeHead(404);res.end();}}
 catch{res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'Configure the MEMOIR Supabase environment before using this deployment.'}));}
}
