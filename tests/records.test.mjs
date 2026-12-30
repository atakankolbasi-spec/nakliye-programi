import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {totals,branchNames,availableVehicles,availableDrivers,sampleRates,isoToday,setStatus,setDelivery} from '../src/domain.js';
import {upsertCard,archiveCard,addExpense,recordPayment,totalTripCost,carrierBalance} from '../src/records.js';

test('customer and carrier cards can be edited and restored without losing referenced history',()=>{
  const data=seed();
  const customer=upsertCard(data,'customers','c1',{...data.customers[0],name:'örnek müşteri',addresses:['örnek depo a','örnek depo b']});
  assert.equal(customer.name,'ÖRNEK MÜŞTERİ');assert.equal(customer.addresses.length,2);
  archiveCard(data,'customers','c1');assert.equal(data.orders.find(o=>o.id==='o1').customerId,'c1');
  assert(data.customers.find(c=>c.id==='c1').archived);
  archiveCard(data,'customers','c1',false);assert(!data.customers.find(c=>c.id==='c1').archived);
  assert.throws(()=>upsertCard(data,'carriers','',{name:'BATI TAŞIMACILIK',city:'İZMİR',terms:'30 GÜN'}));
});
test('busy assets cannot be archived, reassigned or reduced below their load',()=>{
  const data=seed();
  assert.throws(()=>archiveCard(data,'vehicles','v1'));
  assert.throws(()=>archiveCard(data,'drivers','d1'));
  assert.throws(()=>archiveCard(data,'carriers','k1'));
  const vehicle={...data.vehicles[0],insurance:isoToday(),capacity:5};
  assert.throws(()=>upsertCard(data,'vehicles','v1',vehicle));
  assert.throws(()=>upsertCard(data,'vehicles','v1',{...vehicle,capacity:24,carrierId:'k2'}));
  archiveCard(data,'vehicles','v5');assert(!availableVehicles(data).some(v=>v.id==='v5'));
  archiveCard(data,'vehicles','v5',false);assert(availableVehicles(data).some(v=>v.id==='v5'));
});
test('new carrier assets and drivers respect availability and archived source',()=>{
  const data=seed();const c=upsertCard(data,'carriers','',{name:'örnek taşıyıcı',city:'ankara',terms:'15 gün',bank:'örnek',iban:'örnek hesap'});
  const v=upsertCard(data,'vehicles','',{plate:'06 DEM 001',trailer:'06 DEM 002',branch:'ANKARA',carrierId:c.id,capacity:24,inspection:isoToday(),insurance:isoToday()});
  const d=upsertCard(data,'drivers','',{name:'örnek sürücü',branch:'ANKARA',carrierId:c.id,licence:'CE',expiry:isoToday(),healthExpiry:isoToday()});
  assert(availableVehicles(data).some(x=>x.id===v.id));assert(availableDrivers(data).some(x=>x.id===d.id));
  archiveCard(data,'carriers',c.id);assert(!availableVehicles(data).some(x=>x.id===v.id));assert(!availableDrivers(data).some(x=>x.id===d.id));
});
test('branch renaming keeps orders, trips, assets and ledger amounts reconciled',()=>{
  const data=seed();const before=totals(data,{branch:'ANKARA'});
  upsertCard(data,'branches','b2',{name:'ankara merkez',city:'ankara'});
  assert(branchNames(data).includes('ANKARA MERKEZ'));
  assert.deepEqual(totals(data,{branch:'ANKARA MERKEZ'}),before);
  assert.equal(data.trips.find(t=>t.id==='t1').executor,'ANKARA MERKEZ');
  assert.throws(()=>archiveCard(data,'branches','b2'));
  const branch=upsertCard(data,'branches','',{name:'örnek şube',city:'eskişehir'});
  archiveCard(data,'branches',branch.id);assert(!branchNames(data,true).includes('ÖRNEK ŞUBE'));
});
test('expense currencies use their own saved rate and reduce only executor profit',()=>{
  const data=seed();const company=totals(data),owner=totals(data,{branch:'İSTANBUL'}),executor=totals(data,{branch:'ANKARA'});
  const before=totalTripCost(data,data.trips[0]);
  addExpense(data,{tripId:'t1',category:'YAKIT',amount:100,currency:'EUR',date:isoToday(),rates:{TRY:1,EUR:50,USD:46},notes:'örnek'});
  assert.equal(totals(data).profit,company.profit-5000);
  assert.equal(totals(data,{branch:'ANKARA'}).profit,executor.profit-5000);
  assert.equal(totals(data,{branch:'İSTANBUL'}).profit,owner.profit);
  assert.equal(totalTripCost(data,data.trips[0]),before+5000);
  assert.equal(branchNames(data).reduce((sum,branch)=>sum+totals(data,{branch}).profit,0),totals(data).profit);
  assert.throws(()=>addExpense(data,{tripId:'t1',category:'YAKIT',amount:-1,currency:'EUR',date:isoToday(),rates:sampleRates}));
});
test('collections and carrier payments change balances without double-counting profit',()=>{
  const data=seed();const before=totals(data);const balance=carrierBalance(data,'k1').TRY;
  recordPayment(data,{side:'customer',referenceId:'o1',amount:1000,date:isoToday(),method:'BANKA'});
  recordPayment(data,{side:'carrier',referenceId:'t2',amount:100000,date:isoToday(),method:'BANKA'});
  assert.equal(totals(data).profit,before.profit);assert.equal(totals(data).receivable,before.receivable-45000);
  assert.equal(carrierBalance(data,'k1').TRY,balance-100000);assert.equal(data.payments.length,2);
  assert.throws(()=>recordPayment(data,{side:'carrier',referenceId:'t2',amount:99999999,date:isoToday(),method:'BANKA'}));
  assert.throws(()=>recordPayment(data,{side:'carrier',referenceId:'t1',amount:1,date:isoToday(),method:'BANKA'}));
});
test('partial shipments have independent deliveries and cannot close the trip early',()=>{
  const data=seed();
  assert.throws(()=>setStatus(data,'t3','TESLİM EDİLDİ'));
  setDelivery(data,'o4','TESLİM EDİLDİ');assert.throws(()=>setStatus(data,'t3','TESLİM EDİLDİ'));
  assert.equal(data.orders.find(o=>o.id==='o5').delivery,'YÜKLENDİ');
  setDelivery(data,'o5','TESLİM EDİLDİ');setStatus(data,'t3','TESLİM EDİLDİ');
  assert(availableVehicles(data).some(v=>v.id==='v3'));
});
test('separate demo companies start with independent records and no shared balances',()=>{
  const a=seed('demo-a'),b=seed('demo-b');
  upsertCard(b,'customers','',{name:'sadece b',city:'ankara',kind:'GÖNDERİCİ'});
  assert.equal(a.customers.length,4);assert.equal(b.customers.length,1);
  assert.equal(totals(b).profit,0);assert.equal(totals(a).profit,2090000);
  assert.notEqual(a.branches,b.branches);
});

test('a vehicle card can carry its usual driver, and the driver follows the vehicle rules',()=>{
  const data=seed();
  const own=data.vehicles.find(v=>!v.carrierId&&!v.archived),ownDriver=data.drivers.find(d=>!d.carrierId&&!d.archived);
  const base={...own,insurance:own.insurance??own.inspection};
  assert.equal(upsertCard(data,'vehicles',own.id,{...base,driverId:ownDriver.id}).driverId,ownDriver.id);
  assert.equal(upsertCard(data,'vehicles',own.id,{...base,driverId:''}).driverId,null,'boş seçim sürücüyü kaldırır');
  assert.throws(()=>upsertCard(data,'vehicles',own.id,{...base,driverId:'yok'}),/SÜRÜCÜ/);
  const other=data.drivers.find(d=>d.carrierId&&!d.archived);
  assert.throws(()=>upsertCard(data,'vehicles',own.id,{...base,driverId:other.id}),/KAYNA/,'başka kaynağın sürücüsü bağlanamaz');
  // bir sürücü aynı anda tek aracın sürücüsüdür: yeni araca bağlanınca eskisinden düşer
  upsertCard(data,'vehicles',own.id,{...base,driverId:ownDriver.id});
  const second=data.vehicles.find(v=>!v.carrierId&&!v.archived&&v.id!==own.id);
  upsertCard(data,'vehicles',second.id,{...second,insurance:second.insurance??second.inspection,driverId:ownDriver.id});
  assert.equal(data.vehicles.find(v=>v.id===own.id).driverId,null);
  assert.equal(data.vehicles.find(v=>v.id===second.id).driverId,ownDriver.id);
  // arşivlenen sürücü araç kartlarından düşer
  if(!data.trips.some(t=>t.driverId===ownDriver.id&&t.status!=='TESLİM EDİLDİ')){
    archiveCard(data,'drivers',ownDriver.id);
    assert.equal(data.vehicles.find(v=>v.id===second.id).driverId,null);
  }
});
