import {test} from 'node:test';
import assert from 'node:assert/strict';
import {kurAl,kurYazi,gecerli} from './kur.js';
const kutu=(ilk={})=>{const m=new Map(Object.entries(ilk));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),m}};
const ornek={tarih:'2026-12-29',kurlar:{TRY:1,EUR:60.1234,USD:51.6761},kaynak:'TCMB DÖVİZ SATIŞ'};
test('günün kuru formların okuduğu değerlere yazılır ve saklanır',async()=>{
 const hedef={TRY:1,EUR:45,USD:42},s=kutu();
 const k=await kurAl(async()=>ornek,s,hedef);
 assert.deepEqual(hedef,{TRY:1,EUR:60.1234,USD:51.6761});
 assert.equal(k.guncel,true);
 assert.equal(kurYazi(k),'€ 60,1234 · $ 51,6761 · MERKEZ BANKASI 29.12.2026');
 assert.ok(s.m.has('nt.kur'));
});
test('kaynak yanıt vermezse son saklanan kur kullanılır ve eski olduğu yazılır',async()=>{
 const s=kutu();await kurAl(async()=>ornek,s,{});
 const hedef={TRY:1,EUR:45,USD:42};
 const k=await kurAl(async()=>{throw Error('ağ')},s,hedef);
 assert.equal(hedef.EUR,60.1234);assert.equal(k.guncel,false);
 assert.ok(kurYazi(k).endsWith('· ESKİ KUR'));
});
test('kur hiç alınamadıysa değerlere dokunulmaz ve uyarı yazılır',async()=>{
 const hedef={TRY:1,EUR:45,USD:42};
 assert.equal(await kurAl(async()=>{throw Error()},kutu(),hedef),null);
 assert.deepEqual(hedef,{TRY:1,EUR:45,USD:42});
 assert.equal(kurYazi(null),'KUR ALINAMADI · FORMDAKİ KURU KONTROL EDİN');
});
test('bozuk ya da saçma kur kabul edilmez',async()=>{
 for(const kotu of [null,{},{tarih:'29.12.2026',kurlar:{EUR:60,USD:50}},{tarih:'2026-12-29',kurlar:{EUR:0,USD:50}},{tarih:'2026-12-29',kurlar:{EUR:'60',USD:50}},{tarih:'2026-12-29',kurlar:{EUR:60}},{tarih:'2026-12-29',kurlar:{EUR:1e9,USD:50}}])
   assert.equal(gecerli(kotu),false);
 const hedef={EUR:45,USD:42};
 assert.equal(await kurAl(async()=>({tarih:'2026-12-29',kurlar:{EUR:-1,USD:50}}),kutu({'nt.kur':'bozuk'}),hedef),null);
 assert.deepEqual(hedef,{EUR:45,USD:42});
});
