import assert from 'node:assert/strict';
import fs from 'node:fs';
import {selectSuite,suites} from '../run.mjs';

const original=[...suites.e2e];
assert.equal(original.length,21,'Retain the complete existing E2E manifest');
const groups=[1,2,3].map(index=>selectSuite('e2e',`${index}/3`));
assert.deepEqual(groups.map(group=>group.length),[7,7,7]);
assert.equal(new Set(groups.flat()).size,21,'No duplicated test execution across shards');
assert.deepEqual(groups.flat().sort(),[...original].sort(),'No missing tests across shards');
assert.deepEqual(suites.e2e,original,'Selection must not mutate the manifest');
assert.deepEqual(selectSuite('e2e'),original,'Local unsharded runs retain all tests');
assert.deepEqual(selectSuite('e2e','1/1'),original);
assert.equal(selectSuite('all').length,suites.unit.length+original.length);
for(const value of ['0/3','4/3','1/0','1/22','1','1/3x','-1/3','1.5/3','1/9007199254740993'])assert.throws(()=>selectSuite('e2e',value));
assert.throws(()=>selectSuite('unit','1/3'));
assert.throws(()=>selectSuite('missing'));
for(const file of original)assert(fs.existsSync(new URL('../'+file,import.meta.url)));
console.log('PASS E2E sharding: all 21 files exactly once across three groups, sequential local default, rejected invalid/empty groups');
