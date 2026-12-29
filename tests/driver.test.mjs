import {test} from 'node:test';
import assert from 'node:assert/strict';
import {example,change} from '../src/driver-state.js';

test('driver demo enforces arrival, evidence and completion in order',()=>{
  const start=example();
  assert.throws(()=>change(start,'finish'));
  const road=change(start,'start');
  assert.throws(()=>change(road,'start'));
  assert.equal(start.trips[0].status,'YÜKLENİYOR');
  const arrived=change(road,'arrive');
  const cmr=change(arrived,'photo','sample');
  assert.throws(()=>change(cmr,'finish'));
  const signed=change(cmr,'signature','data:image/png;base64,YQ==');
  const done=change(signed,'finish');
  assert.equal(done.orders[0].delivery,'TESLİM EDİLDİ');
  assert.equal(done.trips[0].status,'TESLİM EDİLDİ');
  assert.throws(()=>change(done,'finish'));
});
test('a break blocks arrival, expenses belong to executing branch',()=>{
  const paused=change(change(example(),'start'),'pause',null,1000);
  assert.throws(()=>change(paused,'arrive'));
  const active=change(paused,'resume',null,4500);
  assert.equal(active.breaks[0].end-active.breaks[0].start,3500);
  const cost={category:'YAKIT',currency:'EUR',amount:13.55};
  assert.throws(()=>change(active,'expense',{...cost,amount:0}));
  const result=change(active,'expense',cost);
  assert.equal(result.expenses[0].branch,'ANKARA');
  assert.equal(result.expenses[0].amount,13.55);
  assert.equal(active.expenses.length,0);
});
