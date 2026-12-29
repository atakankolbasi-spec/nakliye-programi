import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {isoToday} from '../src/domain.js';
import {hizliSefer,sonIs,hizliKar} from '../src/hizli.js';

const KUR={TRY:1,EUR:60,USD:50};
const yuk=(ek={})=>({customerId:'c1',origin:'istanbul',destination:'berlin',weight:18,type:'KOMPLE',amount:28000,currency:'EUR',...ek});
const girdi=(ek={})=>({loads:[yuk()],vehicleId:'v5',driverId:'d5',date:isoToday(),cost:22000,costCurrency:'EUR',rates:KUR,...ek});

test('tek adımda sipariş ve sefer birlikte açılır',()=>{
  const data=seed();const once={o:data.orders.length,t:data.trips.length};
  const {trip,orders}=hizliSefer(data,girdi());
  assert.equal(data.orders.length,once.o+1);assert.equal(data.trips.length,once.t+1);
  assert.equal(orders[0].code,'SP-2010');assert.equal(trip.code,'SF-1052');
  assert.deepEqual(trip.orderIds,[orders[0].id]);
  assert.equal(orders[0].origin,'İSTANBUL');assert.equal(trip.destination,'BERLİN');
  assert.equal(orders[0].branch,'İSTANBUL');assert.equal(trip.owner,'İSTANBUL');assert.equal(trip.executor,'İSTANBUL');
  assert.equal(trip.transfer,0);assert.equal(trip.status,'PLANLANDI');assert.equal(trip.international,true);
  assert.equal(orders[0].paid,0);assert.equal(orders[0].due,isoToday());assert.deepEqual(trip.rates,KUR);
  assert.match(data.activity[0].text,/SF-1052/);
});
test('şube verilmezse aracın şubesi, gider boşsa sıfır kullanılır; TL iş yurt içi sayılır',()=>{
  const data=seed();
  const {trip,orders}=hizliSefer(data,girdi({loads:[yuk({currency:'TRY',destination:'ankara'})],vehicleId:'v6',driverId:'d6',cost:'',costCurrency:'TRY'}));
  assert.equal(orders[0].branch,'ANKARA');assert.equal(trip.cost,0);assert.equal(trip.international,false);
});
test('birden çok yük parsiyel olur; güzergâh ilk yüklemeden son teslime',()=>{
  const data=seed();
  const {trip,orders}=hizliSefer(data,girdi({loads:[yuk({weight:6,destination:'sofya'}),yuk({customerId:'c2',origin:'bursa',destination:'viyana',weight:8,amount:9000})]}));
  assert.equal(orders.length,2);assert(orders.every(o=>o.type==='PARSİYEL'));
  assert.equal(trip.origin,'İSTANBUL');assert.equal(trip.destination,'VİYANA');assert.equal(trip.orderIds.length,2);
  assert.deepEqual(orders.map(o=>o.code),['SP-2010','SP-2011']);
});
test('hata olursa hiçbir kayıt eklenmez',()=>{
  for(const [ek,mesaj] of [
    [{vehicleId:'v1',driverId:'d1'},/MÜSAİT ARAÇ/],
    [{loads:[yuk({weight:30})]},/KAPASİTE/],
    [{loads:[yuk({customerId:'yok'})]},/MÜŞTERİ/],
    [{loads:[yuk({amount:0})]},/TUTAR/],
    [{loads:[]},/EN AZ BİR YÜK/],
    [{driverId:'d4'},/AYNI KAYNAK/],
    [{executor:'ANKARA'},/İÇ TAŞIMA/],
    [{rates:{TRY:1,EUR:0,USD:50}},/KUR/],
    [{cost:-5},/GİDER/],
  ]){
    const data=seed();const once=JSON.stringify(data);
    assert.throws(()=>hizliSefer(data,girdi(ek)),mesaj,JSON.stringify(ek));
    assert.equal(JSON.stringify(data),once,'veri değişmemeli: '+JSON.stringify(ek));
  }
});
test('ayrıntılar verilirse kullanılır',()=>{
  const data=seed();const d=isoToday();
  const {trip,orders}=hizliSefer(data,girdi({branch:'İSTANBUL',executor:'ANKARA',transfer:500,vehicleId:'v6',driverId:'d6',paid:1000,due:d,notes:'acil',international:false,payDue:d}));
  assert.equal(trip.executor,'ANKARA');assert.equal(trip.transfer,500);assert.equal(orders[0].paid,1000);assert.equal(orders[0].notes,'ACİL');assert.equal(trip.international,false);
  assert.equal(trip.payDue,undefined,'özmal araçta taşıyıcı vadesi tutulmaz');
});
test('müşterinin son işi hazır bilgi olarak gelir',()=>{
  const data=seed();
  const s=sonIs(data,'c4');
  assert.deepEqual(Object.keys(s).sort(),['amount','currency','destination','origin','type','weight']);
  assert.equal(s.origin,data.orders.filter(o=>o.customerId==='c4').at(-1).origin);
  assert.equal(sonIs(data,'yok'),null);
});
test('kâr, gelir ve gider seçilen kurla aynı paraya çevrilerek hesaplanır',()=>{
  assert.equal(hizliKar([{amount:28000,currency:'EUR'}],22000,'EUR',KUR,'EUR'),6000);
  assert.equal(hizliKar([{amount:1000,currency:'EUR'},{amount:600,currency:'USD'}],30000,'TRY',KUR,'TRY'),60000);
  assert.equal(hizliKar([{amount:'',currency:'EUR'}],'','EUR',KUR,'EUR'),0);
});
