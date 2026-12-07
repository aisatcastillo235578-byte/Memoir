import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const suites={
 unit:['unit/animation-clock.test.mjs','unit/initial-route.test.mjs','unit/deployment-origin.test.mjs','unit/archive-layout.test.mjs','unit/structure.test.mjs','unit/quad-transform.test.mjs','unit/student.test.mjs','unit/scene-theme.test.mjs','unit/security.test.mjs','unit/supabase-config.test.mjs','unit/e2e-shards.test.mjs'],
 archive:['e2e/folders.test.mjs','e2e/folder-navigation.test.mjs'],
 camera:['e2e/transitions.test.mjs','e2e/entrance.test.mjs'],
 adaptive:['e2e/mobile-adaptive.test.mjs','e2e/mobile-recovery.test.mjs','e2e/chapter-entry.test.mjs','e2e/pickup-clock.test.mjs','e2e/chapter-layout.test.mjs','e2e/direct-routes.test.mjs'],
 e2e:['e2e/startup.test.mjs','e2e/capture.test.mjs','e2e/smoke.test.mjs','e2e/folders.test.mjs','e2e/folder-navigation.test.mjs','e2e/monitor.test.mjs','e2e/monitor-motion.test.mjs','e2e/transitions.test.mjs','e2e/entrance.test.mjs','e2e/sunrise.test.mjs','e2e/polish.test.mjs','e2e/figma-design.test.mjs','e2e/admin.test.mjs','e2e/supabase-admin.test.mjs','e2e/contact.test.mjs','e2e/mobile-adaptive.test.mjs','e2e/mobile-recovery.test.mjs','e2e/chapter-entry.test.mjs','e2e/pickup-clock.test.mjs','e2e/chapter-layout.test.mjs','e2e/direct-routes.test.mjs'],
};
export function selectSuite(name,shard){
 const files=name==='all'?[...suites.unit,...suites.e2e]:suites[name];
 if(!files)throw new Error(`Unknown suite: ${name}. Use unit, archive, camera, e2e, or all.`);
 if(!shard)return files;
 if(name!=='e2e')throw new Error('E2E_SHARD only applies to the e2e suite.');
 const match=/^([1-9]\d*)\/([1-9]\d*)$/.exec(shard);
 const index=Number(match?.[1]),count=Number(match?.[2]);
 if(!match||!Number.isSafeInteger(index)||!Number.isSafeInteger(count)||index>count||count>files.length)throw new Error('E2E_SHARD must be index/count with nonempty groups, for example 1/3.');
 return files.filter((_,i)=>i%count===index-1);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const name=process.argv[2]||'unit',shard=process.env.E2E_SHARD,files=selectSuite(name,shard);
 if(shard)console.log(`E2E shard ${shard}: ${files.length} of ${suites.e2e.length} files`);
 // Each runner stays sequential: software WebGL contexts must not compete.
 for(const file of files){
  console.log(`Running ${file}`);
  const result=spawnSync(process.execPath,[fileURLToPath(new URL(file,import.meta.url))],{cwd:fileURLToPath(new URL('..',import.meta.url)),stdio:'inherit',env:process.env});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
 }
 console.log(`PASS: ${name} suite${shard?` shard ${shard}`:''} (${files.length} files)`);
}
