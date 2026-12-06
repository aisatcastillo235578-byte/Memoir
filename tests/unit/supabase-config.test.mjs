import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import config from '../../vite.config.js';
import {productionHeaders} from '../../config/security-headers.js';
import {assertPublishableKey,assertServerKey} from '../../server/supabase-config.mjs';
import {createSupabaseBackend} from '../../server/supabase-api.mjs';
const value=config({mode:'test'});
assert.deepEqual(value.envPrefix,[]);
assert.deepEqual(Object.keys(value.define).sort(),['import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY','import.meta.env.VITE_SUPABASE_URL']);
assert(!JSON.stringify(value.define).includes('SUPABASE_RATE_LIMIT_SECRET'));
assert(!JSON.stringify(value.define).includes('SUPABASE_RATE_LIMIT_KEY'));
assert.doesNotThrow(()=>assertPublishableKey('sb_publishable_'+'test'.repeat(8)));
assert.throws(()=>assertPublishableKey('sb_'+'secret_'+'test'.repeat(8)),/forbidden/);
const encoded=role=>['test',Buffer.from(JSON.stringify({role})).toString('base64url'),'test'].join('.');
assert.doesNotThrow(()=>assertPublishableKey(encoded('anon')));assert.throws(()=>assertPublishableKey(encoded('service_role')),/forbidden/);
assert.doesNotThrow(()=>assertServerKey('sb_'+'secret_'+'test'.repeat(8)));
assert.doesNotThrow(()=>assertServerKey(encoded('service_role')));
for(const key of ['',encoded('anon'),'sb_publishable_'+'test'.repeat(8)])assert.throws(()=>assertServerKey(key),/server-only/);
assert.throws(()=>createSupabaseBackend({url:'https://example.test',key:'sb_publishable_test_key_only',rateSecret:'x'.repeat(32),rateLimitKey:'sb_publishable_test_key_only'}),/server-only/);
const vercel=JSON.parse(fs.readFileSync('vercel.json','utf8'));
const history=JSON.parse(fs.readFileSync('supabase/migration-history.json','utf8'));
assert.deepEqual(history.migrations.map(m=>m.version),['20261205133323','20261205133335','20261205164106','20261206065359']);
const sqlFiles=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql'));
assert(sqlFiles.every(f=>/^\d{14}_[a-z0-9_]+\.sql$/.test(f)));
assert.equal(new Set(sqlFiles.map(f=>f.split('_')[0])).size,sqlFiles.length,'Migration versions must not be duplicated');
for(const m of history.migrations){
 assert.equal(m.file,m.version+'_'+m.name+'.sql');
 assert(!fs.existsSync('supabase/migrations/'+m.previousFile),'Old version must not remain pending for replay');
 assert.equal(createHash('sha256').update(fs.readFileSync('supabase/migrations/'+m.file)).digest('hex'),m.sha256,'Reconciled SQL must remain byte-identical');
}
const headers=Object.fromEntries(vercel.headers[0].headers.map(h=>[h.key,h.value]));assert.deepEqual(headers,productionHeaders);
// Vite's Vercel function routing needs an explicit wildcard rewrite for nested
// endpoints. The Next.js-style filename alone only matched one path segment.
const apiRewrite=vercel.rewrites.find(r=>r.source==='/api/:path*');
assert.equal(apiRewrite?.destination,'/api/[...path]');
assert(vercel.rewrites.some(r=>r.source==='/media/:id'&&r.destination===apiRewrite.destination));
assert(vercel.rewrites.some(r=>r.source==='/admin/:path*'));
assert(vercel.rewrites.some(r=>r.source.includes('year-1')));
console.log('PASS: exact public environment allowlist, no privileged client configuration, Vercel headers and media/admin/chapter rewrites');
