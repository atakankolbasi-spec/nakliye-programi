import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {coz,hazirla,KAYNAK} from './kur-api.mjs';
const xml=await readFile(new URL('./ornek-tcmb.xml',import.meta.url),'utf8');
const yanit=(govde,ok=true)=>({ok,text:async()=>govde});
test('Merkez Bankası dosyasından tarih, avro ve dolar satış kuru okunur',()=>{
 const k=coz(xml);
 assert.equal(k.tarih,'2026-12-29');
 assert.equal(k.kurlar.TRY,1);
 assert.equal(k.kurlar.USD,51.6761);
 assert.ok(k.kurlar.EUR>k.kurlar.USD&&k.kurlar.EUR<200);
 assert.deepEqual(Object.keys(k.kurlar),['TRY','EUR','USD']);
});
test('birim 100 olan para birimi bire indirilir, bozuk dosya reddedilir',()=>{
 const y=xml.replace(/(Kod="USD"[\s\S]*?<Unit>)1(<\/Unit>)/,'$1100$2');
 assert.equal(coz(y).kurlar.USD,0.5168);
 assert.throws(()=>coz('<html>bakım</html>'));
 assert.throws(()=>coz(xml.replace(/(Kod="EUR"[\s\S]*?<ForexSelling>)[\d.]+/,'$10')));
 assert.throws(()=>coz(xml.replace(/(Kod="EUR"[\s\S]*?<ForexSelling>)[\d.]+/,'$1')));
});
test('yanıt yalnızca site adresine açılır, yalnızca okuma kabul eder',async()=>{
 let adres;
 const h=hazirla('https://site.test',async u=>{adres=u;return yanit(xml)});
 const r=await h(new Request('https://x.test/kur'));
 assert.equal(r.status,200);assert.equal(adres,KAYNAK);
 assert.equal(r.headers.get('access-control-allow-origin'),'https://site.test');
 assert.equal((await r.json()).kaynak,'TCMB DÖVİZ SATIŞ');
 assert.equal((await h(new Request('https://x.test/kur',{method:'POST'}))).status,405);
 assert.equal((await h(new Request('https://x.test/kur',{method:'OPTIONS'}))).status,204);
});
test('kur yarım saat saklanır; kaynak susarsa son kur verilir, hiç yoksa 503',async()=>{
 let sayi=0,saat=0,bozuk=false;
 const h=hazirla('https://site.test',async()=>{sayi++;if(bozuk)throw Error();return yanit(xml)},()=>saat);
 await h(new Request('https://x.test/kur'));await h(new Request('https://x.test/kur'));
 assert.equal(sayi,1);
 saat=31*60*1000;bozuk=true;
 const r=await h(new Request('https://x.test/kur'));
 assert.equal(r.status,200);assert.equal(sayi,2);
 const bos=hazirla('https://site.test',async()=>yanit('',false));
 assert.equal((await bos(new Request('https://x.test/kur'))).status,503);
});
