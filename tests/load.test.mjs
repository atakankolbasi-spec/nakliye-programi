import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrange,reactions,sample} from '../src/load-model.js';
import {shipment} from '../src/paper-model.js';
import {seed} from '../src/data.js';
const trip=()=>shipment(seed(),'t3');
test('packing respects dimensions, drop order and deck boundaries',()=>{
 const m=trip();
 for(const width of [80,75,61]){
  m.rows[0].p.width=width;
  const {items}=arrange(m,sample);
  assert.equal(items.length,24);
  items.forEach((a,i)=>{
    assert.ok(a.x>=0&&a.z>=0&&a.x+a.l<=1360&&a.z+a.w<=248);
    for(const b of items.slice(i+1)){
     assert.ok(a.x+a.l<=b.x||a.z+a.w<=b.z);
     assert.ok(a.r.p.stop>=b.r.p.stop);
    }
  });
 }
});
test('missing, duplicate, too tall and excessive loads rejected',()=>{
 for(const patch of [{pallets:0},{width:null},{height:256},{pallets:35},{stop:1}]){
  const m=trip();Object.assign(m.rows[0].p,patch);assert.throws(()=>arrange(m));
 }
});
test('static reaction at each support and midpoint',()=>{
 const a={...sample,pin:150,group:1050,hitch:300,base:400};
 for(const [x,expected] of [[100,[5400,5100,4800,15300]],[550,[5300,4800,5200,15300]],[1000,[5200,4500,5600,15300]]]){
  assert.deepEqual(reactions([{x,l:100,kg:800}],a).values,expected);
 }
 assert.throws(()=>arrange(trip(),{...a,group:150}));
});
test('conservation after unloading, excess and shift',()=>{
 const {stages,offset}=arrange(trip(),{...sample,maxTotal:25000});
 assert.notEqual(offset,200);
 assert.deepEqual(stages.map(s=>Math.round(s.values[3])),[30500,23500]);
 assert.equal(Math.round(stages[0].excess[3]),5500);
 for(const {values:[f,d,r,total]} of stages)assert.ok(Math.abs(f+d+r-total)<1e-7);
});

import {positionError,evaluatePlan} from '../src/load-model.js';
test('manual placement rejects overlap and overhang, detects blocked deliveries',()=>{
 const p=arrange(trip());
 assert.ok(positionError(p.items,0,-1,4));
 assert.ok(positionError(p.items,0,0,169));
 assert.ok(positionError(p.items,0,320,4));
 assert.equal(positionError(p.items,0,80,4),'');
 const before=evaluatePlan(p,sample);
 assert.equal(before.blocked,false);
 p.items[23].x=0;
 const after=evaluatePlan(p,sample);
 assert.equal(after.blocked,true);
 assert.equal(after.front,0);
 assert.ok(after.stages[0].values[2]<before.stages[0].values[2]);
 assert.deepEqual(after.stages[1],before.stages[1]);
});
import {captureLayout,restoreLayout} from '../src/load-model.js';
test('saved layout validation is atomic and refuses changed loads',()=>{
 const m=trip(),plan=arrange(m);
 const snap=captureLayout(m,plan,sample,true,0);
 snap.positions[0]=[0,4];
 snap.positions[1]=[0,4];
 assert.equal(restoreLayout(m,plan,snap),false);
 assert.equal(plan.items[0].x,200);
 snap.positions[1]=[200,84];
 assert.equal(restoreLayout(m,plan,snap),true);
 assert.equal(plan.items[0].x,0);
 m.rows[0].kg++;
 assert.equal(restoreLayout(m,plan,snap),false);
});
import {selectDeck,validLayout,metrics,changePallet,sequence,extraSpaces} from '../src/load-model.js';
test('V4 rotations, stacked layout, centre, unload order, saved positions',()=>{
 const m=trip(),p=arrange(m),items=p.items;
 assert.ok(extraSpaces(items)>0);
 items[23]=changePallet(items,23,'rotate');
 assert.equal(items[23].w,120);
 assert.ok(validLayout(items));
 items[23]=changePallet(items,23,'rotate');
 const before=metrics(items);
 items[23]=changePallet(items,23,'stack');
 assert.ok(validLayout(items));
 assert.equal(before.area-metrics(items).area,9600);
 const base=items[23].base;
 assert.throws(()=>changePallet(items,base,'rotate'));
 assert.ok(sequence(items,true).indexOf(23)<sequence(items,true).indexOf(base));
 const saved=captureLayout(m,p,sample,true,23),clone=arrange(m);
 assert.ok(restoreLayout(m,clone,saved));assert.equal(clone.items[23].base,base);
 assert.equal(clone.items[23].angle,180);
 items[23]=changePallet(items,23,'stack');assert.ok(validLayout(items));
 const large=trip();large.rows[0].p.pallets=30;
 assert.throws(()=>arrange(large));
 assert.ok(validLayout(arrange(large,null,'stacked').items));
});
test('V4 trailer constraints and unchanged shipment weight',()=>{
 try{
  const m=trip();
  selectDeck('40 FT KONTEYNER');
  assert.throws(()=>changePallet(arrange(m).items,23,'stack'));
  selectDeck('MEGA DORSE');
  const p=arrange(m,sample,'stacked');
  assert.ok(validLayout(p.items));
  assert.equal(Math.round(p.stages[0].values[3]),30500);
  assert.ok(Math.abs(metrics(p.items).used-4.8)<1e-7);
 }finally{selectDeck('TENTELİ DORSE');}
});