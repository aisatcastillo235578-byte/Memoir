// Only Vercel's trusted server environment supplies the preview origin. Never
// trust Host/X-Forwarded-Host or a caller-supplied Origin as configuration.
export function deploymentOrigin(env=process.env){
 if(env.VERCEL_ENV==='preview'){
  const host=env.VERCEL_URL;
  if(typeof host!=='string'||!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.vercel\.app$/.test(host))throw Error('Configure the trusted Vercel preview deployment URL.');
  return `https://${host}`;
 }
 const url=new URL(env.APP_ORIGIN||'');
 if(url.protocol!=='https:'||url.origin!==env.APP_ORIGIN||url.username||url.password)throw Error('Configure an exact HTTPS APP_ORIGIN.');
 return url.origin;
}
