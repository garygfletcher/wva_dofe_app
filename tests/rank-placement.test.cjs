const {test}=require('node:test');const assert=require('node:assert/strict');
const {placeRank}=require('../lib/rank-placement.ts');
test('placing a rank moves it from an incorrect slot without duplicates',()=>{assert.deepEqual(placeRank({'0':'captain','1':'lieutenant'},[],'1','captain'),{'0':'','1':'captain'})});
test('correct ranks and their positions cannot be changed',()=>{const saved={'0':'midshipman','1':'captain'};assert.deepEqual(placeRank(saved,['0'],'1','midshipman'),saved);assert.deepEqual(placeRank(saved,['0'],'0','captain'),saved)});
