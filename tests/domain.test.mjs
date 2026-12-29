import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../src/data.js';
import { totals, BRANCHES, setStatus, availableVehicles, availableDrivers, validateOrder, validateTrip, csv, upper, sampleRates } from '../src/domain.js';

test('internal transfers cancel at company level and branch profits reconcile',()=>{
  const data=seed();const company=totals(data);const all=BRANCHES.map(branch=>totals(data,{branch}));
  assert.equal(company.revenue,4310000);
  assert.equal(company.cost,2220000);
  assert.equal(company.profit,2090000);
  assert.equal(all.reduce((s,r)=>s+r.profit,0),company.profit);
  assert.equal(totals(data,{branch:'İSTANBUL'}).revenue,1560000);
  assert.equal(totals(data,{branch:'İSTANBUL'}).cost,990000);
  assert.equal(totals(data,{branch:'ANKARA'}).revenue,2970000);
});
test('report-date exchange rates never alter transaction amounts or saved snapshots',()=>{
  const data=seed();const frozen=JSON.stringify(data);const actual=totals(data,{currency:'EUR'});
  const translated=totals(data,{currency:'EUR',rates:{TRY:1,EUR:50,USD:46}});
  assert.notEqual(actual.revenue,translated.revenue);
  assert.equal(JSON.stringify(data),frozen);
  const company=totals(data,{rates:{TRY:1,EUR:50,USD:46}});
  assert.equal(BRANCHES.map(branch=>totals(data,{branch,rates:{TRY:1,EUR:50,USD:46}}).profit).reduce((a,b)=>a+b,0),company.profit);
});
test('status moves forward only; completed vehicles and drivers become available',()=>{
  const data=seed();assert(!availableVehicles(data).some(v=>v.id==='v1'));
  assert(!availableDrivers(data).some(v=>v.id==='d1'));
  assert.throws(()=>setStatus(data,'t1','PLANLANDI'));
  setStatus(data,'t1','TESLİM EDİLDİ');
  assert(availableVehicles(data).some(v=>v.id==='v1'));
  assert(availableDrivers(data).some(v=>v.id==='d1'));
  assert.throws(()=>setStatus(data,'t1','YOLDA'));
});
test('orders require a customer, positive amount, matching currency rates and valid due date',()=>{
  const data=seed();const o=structuredClone(data.orders[0]);validateOrder(o,data);
  assert.throws(()=>validateOrder({...o,amount:-1},data));
  assert.throws(()=>validateOrder({...o,paid:o.amount+1},data));
  assert.throws(()=>validateOrder({...o,customerId:'missing'},data));
  assert.throws(()=>validateOrder({...o,due:'2000-01-01'},data));
  assert.throws(()=>validateOrder({...o,rates:{TRY:1,EUR:0,USD:42}},data));
});
test('partial trips enforce unique orders, capacity, branch and matching carrier',()=>{
  const data=seed();const trip={id:'new',code:'SF-1052',orderIds:['o7','o8'],owner:'İSTANBUL',executor:'ANKARA',origin:'İSTANBUL',destination:'İZMİR',vehicleId:'v5',driverId:'d5',international:false,cost:100000,transfer:150000,currency:'TRY',date:data.orders[6].date,rates:sampleRates};
  validateTrip(trip,data);
  assert.throws(()=>validateTrip({...trip,orderIds:['o1']},data));
  assert.throws(()=>validateTrip({...trip,orderIds:['o7','o7']},data));
  assert.throws(()=>validateTrip({...trip,orderIds:['o7','o9']},data));
  assert.throws(()=>validateTrip({...trip,transfer:0},data));
  assert.throws(()=>validateTrip({...trip,driverId:'d4'},data));
  data.vehicles.find(v=>v.id==='v5').capacity=9;
  assert.throws(()=>validateTrip(trip,data));
});
test('empty periods return zeroes instead of seeded headline numbers',()=>{
  assert.deepEqual(totals(seed(),{period:'2000-01'}),{revenue:0,cost:0,profit:0,receivable:0});
});
test('Excel export escapes quotes and formula payloads, Turkish uppercase is correct',()=>{
  const text=csv([['=1+1',' +1','@SUM(A1)','x"y']]);
  assert(text.includes('"\'=1+1"'));assert(text.includes('"\' +1"'));assert(text.includes('"\'@SUM(A1)"'));assert(text.includes('"x""y"'));
  assert.equal(upper('istanbul ızgara şube gelir'),'İSTANBUL IZGARA ŞUBE GELİR');
});
