import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocation,elapsed,customerResult,fleetStats} from '../src/v5-model.js';
import {seed} from '../src/data.js';
import {convert} from '../src/domain.js';
import {totalTripCost} from '../src/records.js';
test('GÜMRÜK · GECE GEÇİŞİ',()=>{
 assert.equal(elapsed('2026-11-10T23:30','2026-11-11T01:45'),135);
 assert.throws(()=>elapsed('2026-11-11T12:30','2026-11-11T10:00'));
});
test('DORSELER · AĞIRLIK VE HACİM',()=>{
 const input={count:42,length:120,width:80,height:130,capacity:24000,weight:650};
 const p=allocation(input);
 assert.deepEqual(p.map(x=>x.items.length),[33,9]);
 assert.equal(p[0].total,21450);
 assert.equal(p[1].left+p[1].right,5850);
 assert.equal(p[0].center,680);
 assert.equal(allocation({...input,weight:1200}).length,3);
 assert.throws(()=>allocation({...input,height:310}));
});
test('FİLO · İLK DEPO TÜKETİM SAYILMAZ',()=>{
 assert.deepEqual(fleetStats([{kind:'YAKIT',amount:1200,litres:40,km:300},{kind:'YAKIT',amount:600,litres:20,km:400}]),{cost:1800,distance:100,average:20,perKm:6});
});
test('MÜŞTERİ KÂRI · PARSİYEL TAŞIMA BEDELİ BİR KEZ DAĞITILIR',()=>{
 const d=seed();d.trips=[d.trips[2]];
 assert.equal(d.customers.reduce((s,c)=>s+customerResult(d,c.id,'EUR',convert,totalTripCost)[1],0),21000);
});