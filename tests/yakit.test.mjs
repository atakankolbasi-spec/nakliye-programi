import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {isoToday} from '../src/domain.js';
import {addExpense} from '../src/records.js';
import {yakitYukle,yakitYerleri,yakitElle,yakitTutar,yakitNot,ELLE_KAPILAR,ELLE_ULKELER} from '../src/yakit.js';

const ORNEK={tarih:{il:'2026-12-24',kapi:'2026-12-29',ulke:'2026-12-21'},
  iller:{'EDİRNE':{fiyat:90.4,ilceler:{}},'İSTANBUL':{fiyat:89.2,ilceler:{'KADIKOY':89}}},
  kapilar:{'KAPIKULE':51.26},ulkeler:{BG:{ad:'BULGARİSTAN',fiyat:1.668,tarih:'2026-12-21'}},eksik:[]};
const bul=(l,id)=>l.find(y=>y.id===id);

test('şehir, ilçe, sınır kapısı ve ülke ayrı ayrı listelenir',()=>{
  yakitYukle(ORNEK);const l=yakitYerleri(seed());
  assert.deepEqual(bul(l,'il:EDİRNE'),{id:'il:EDİRNE',ad:'EDİRNE',tur:'ŞEHİR',fiyat:90.4,para:'TRY',tarih:'2026-12-24',elle:false});
  assert.equal(bul(l,'ilce:İSTANBUL/KADIKOY').ad,'İSTANBUL / KADIKOY');assert.equal(bul(l,'ilce:İSTANBUL/KADIKOY').fiyat,89);
  assert.deepEqual(bul(l,'kapi:KAPIKULE'),{id:'kapi:KAPIKULE',ad:'KAPIKULE',tur:'SINIR KAPISI',fiyat:51.26,para:'TRY',tarih:'2026-12-29',elle:false});
  assert.deepEqual(bul(l,'ulke:BULGARİSTAN'),{id:'ulke:BULGARİSTAN',ad:'BULGARİSTAN',tur:'ÜLKE',fiyat:1.668,para:'EUR',tarih:'2026-12-21',elle:false});
});
test('kaynağı olmayan kapı ve ülkeler fiyatsız gelir; elle girilince firmanın kaydında tutulur',()=>{
  yakitYukle(ORNEK);const data=seed();
  for(const k of ELLE_KAPILAR)assert.equal(bul(yakitYerleri(data),'kapi:'+k).fiyat,null,k);
  for(const u of ELLE_ULKELER)assert.equal(bul(yakitYerleri(data),'ulke:'+u).elle,true,u);
  yakitElle(data,'kapi:HABUR',47.5,'TRY','2026-12-29');
  assert.deepEqual(bul(yakitYerleri(data),'kapi:HABUR'),{id:'kapi:HABUR',ad:'HABUR',tur:'SINIR KAPISI',fiyat:47.5,para:'TRY',tarih:'2026-12-29',elle:true});
  yakitElle(data,'ulke:İRAN',0.35,'USD',isoToday());assert.equal(bul(yakitYerleri(data),'ulke:İRAN').para,'USD');
  yakitElle(data,'kapi:HABUR','','TRY',isoToday());assert.equal(bul(yakitYerleri(data),'kapi:HABUR').fiyat,null,'boş bırakılınca silinir');
  assert.throws(()=>yakitElle(data,'kapi:KAPIKULE',40,'TRY',isoToday()),/KENDİLİĞİNDEN/);
  assert.throws(()=>yakitElle(data,'kapi:HABUR',-1,'TRY',isoToday()),/FİYAT/);
  assert.throws(()=>yakitElle(data,'kapi:HABUR',40,'XXX',isoToday()),/FİYAT/);
  assert.throws(()=>yakitElle(data,'kapi:UYDURMA',40,'TRY',isoToday()),/YER/);
});
test('kaynak gelmemişse otomatik yerler boş, elle girilenler yine listede',()=>{
  yakitYukle(null);const l=yakitYerleri(seed());
  assert.equal(l.filter(y=>!y.elle).length,0);assert.equal(l.length,ELLE_KAPILAR.length+ELLE_ULKELER.length);
  yakitYukle({iller:'bozuk'});assert.equal(yakitYerleri(seed()).filter(y=>!y.elle).length,0);
});
test('tutar litre × litre fiyatıdır; açıklama satırı hazır gelir',()=>{
  assert.deepEqual(yakitTutar(51.26,400),{amount:20504});
  assert.deepEqual(yakitTutar(1.668,350.5),{amount:584.63});
  assert.equal(yakitTutar('',400),null);assert.equal(yakitTutar(51.26,0),null);
  assert.equal(yakitNot({ad:'KAPIKULE',tur:'SINIR KAPISI'},400,51.26,'TRY'),'YAKIT · KAPIKULE SINIR KAPISI · 400 LT × 51,26 TL');
});
test('yakıt gideri mevcut gider kaydına litre bilgisiyle eklenir',()=>{
  const data=seed();
  const x=addExpense(data,{tripId:'t1',category:'YAKIT',amount:20504,currency:'TRY',date:isoToday(),rates:{TRY:1,EUR:60,USD:50},notes:'yakıt',fuel:{place:'kapi:KAPIKULE',litres:400,unit:51.26}});
  assert.equal(x.fuel.litres,400);assert.equal(data.expenses.at(-1).fuel.place,'kapi:KAPIKULE');
});
