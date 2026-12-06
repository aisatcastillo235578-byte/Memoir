import assert from 'node:assert/strict';
import {deploymentOrigin} from '../../server/deployment-origin.mjs';
assert.equal(deploymentOrigin({VERCEL_ENV:'preview',VERCEL_URL:'memoir-unique-user.vercel.app',APP_ORIGIN:'https://production.example'}),'https://memoir-unique-user.vercel.app');
assert.equal(deploymentOrigin({VERCEL_ENV:'production',APP_ORIGIN:'https://memoir.example'}),'https://memoir.example');
for(const host of [undefined,'attacker.example','memoir.vercel.app.evil.test','memoir.vercel.app/path','https://memoir.vercel.app','user@memoir.vercel.app'])assert.throws(()=>deploymentOrigin({VERCEL_ENV:'preview',VERCEL_URL:host}));
const credentialOrigin=new URL('https://memoir.example');credentialOrigin.username='test-user';credentialOrigin.password='test-only';
for(const origin of [undefined,'http://memoir.example','https://memoir.example/path',credentialOrigin.href,'https://memoir.example/'])assert.throws(()=>deploymentOrigin({VERCEL_ENV:'production',APP_ORIGIN:origin}));
console.log('PASS trusted deployment origin: isolated HTTPS preview, exact production origin, rejected host/path/credential injection');
