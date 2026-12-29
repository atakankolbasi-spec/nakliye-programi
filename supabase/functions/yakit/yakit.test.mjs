import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {kadoilCoz,undCoz,abCoz,tollsCoz,hazirla,KAYNAKLAR} from './yakit-api.mjs';
const oku=ad=>readFile(new URL('./'+ad,import.meta.url),'utf8');
const [kadoil,und,ab,tolls]=await Promise.all(['ornek-kadoil.json','ornek-und.html','ornek-ab.json','ornek-tolls.html'].map(oku));

test('il ve ilçe motorin fiyatları okunur; ilçe yalnızca il fiyatından farklıysa tutulur',()=>{
  const r=kadoilCoz(kadoil);
  assert.equal(r.tarih,'2026-12-24');
  assert.equal(r.iller['EDİRNE'].fiyat,90.4);assert.deepEqual(r.iller['EDİRNE'].ilceler,{});
  const ist=r.iller['İSTANBUL'];assert(Object.keys(ist.ilceler).length>0&&Object.keys(ist.ilceler).length<20);
  assert(Object.values(ist.ilceler).every(f=>f!==ist.fiyat&&f>50));assert.equal(r.iller['ARTVİN'].fiyat,91.3);
  assert(r.iller['İSTANBUL'].fiyat>50);
  assert.throws(()=>kadoilCoz('{"allPrices":[]}'));assert.throws(()=>kadoilCoz('<html>'));
  assert.throws(()=>kadoilCoz(JSON.stringify({latestDate:'2026-12-24',allPrices:[{il:'EDİRNE',ilce:'MERKEZ',motorin:'9999'}]})),'akıl dışı fiyat kabul edilmez');
});
test('sınır kapısı fiyatları en yeni satırdan okunur; verisi olmayan kapı atlanır',()=>{
  const r=undCoz(und);
  assert.equal(r.tarih,'2026-12-29');
  assert.equal(r.kapilar['KAPIKULE'],51.26);assert.equal(r.kapilar['HAMZABEYLİ'],51.25);assert.equal(r.kapilar['İPSALA'],51.26);
  assert(!('GÜRBULAK' in r.kapilar));assert(!('TARİH' in r.kapilar));
  assert.throws(()=>undCoz('<table></table>'));
});
test('AB ülke fiyatları litre başına avro olarak okunur; ülke adları Türkçedir',()=>{
  const r=abCoz(ab);
  assert.equal(r.tarih,'2026-12-21');
  assert.deepEqual(r.ulkeler.BG,{ad:'BULGARİSTAN',fiyat:1.668,tarih:'2026-12-21'});
  assert.equal(r.ulkeler.DE.ad,'ALMANYA');assert.equal(r.ulkeler.UA.tarih,'2026-11-01');
  assert.throws(()=>abCoz('{}'));
});
test('AB dışı ülkeler ikinci kaynaktan okunur',()=>{
  const r=tollsCoz(tolls);
  assert.equal(r.tarih,'2026-12-21');
  assert.deepEqual(r.ulkeler.GE,{ad:'GÜRCİSTAN',fiyat:1.72,tarih:'2026-12-21'});
  assert.equal(r.ulkeler.RS.ad,'SIRBİSTAN');assert.equal(r.ulkeler.MK.ad,'KUZEY MAKEDONYA');
  assert.throws(()=>tollsCoz('<p>yok</p>'));
});
const yanit=govde=>({ok:true,text:async()=>govde});
const kaynak={[KAYNAKLAR.il]:kadoil,[KAYNAKLAR.kapi]:und,[KAYNAKLAR.ab]:ab,[KAYNAKLAR.diger]:tolls};
test('dört kaynak tek yanıtta birleşir; AB verisi önceliklidir; saklanır',async()=>{
  let n=0,saat=0;
  const h=hazirla('https://ornek.test',async u=>{n++;return yanit(kaynak[u])},()=>saat);
  const res=await h(new Request('https://x/yakit'));const v=await res.json();
  assert.equal(res.status,200);assert.equal(res.headers.get('access-control-allow-origin'),'https://ornek.test');
  assert.equal(v.iller['EDİRNE'].fiyat,90.4);assert.equal(v.kapilar['KAPIKULE'],51.26);
  assert.equal(v.ulkeler.DE.fiyat,2.078,'AB kaynağı ikinci kaynağın üstüne yazar');assert.equal(v.ulkeler.GE.fiyat,1.72);
  assert.deepEqual(v.tarih,{il:'2026-12-24',kapi:'2026-12-29',ulke:'2026-12-21'});assert.deepEqual(v.eksik,[]);
  assert.equal(n,4);await h(new Request('https://x/yakit'));assert.equal(n,4,'süre dolmadan yeniden istenmez');
  saat=7*3600*1000;await h(new Request('https://x/yakit'));assert.equal(n,8);
});
test('bir kaynak bozulursa diğerleri verilir, bozulan eksik diye bildirilir; sonra son değer korunur',async()=>{
  let bozuk=new Set([KAYNAKLAR.kapi]),saat=0;
  const h=hazirla('https://ornek.test',async u=>bozuk.has(u)?{ok:false,text:async()=>''}:yanit(kaynak[u]),()=>saat);
  let v=await (await h(new Request('https://x/yakit'))).json();
  assert.deepEqual(v.eksik,['kapi']);assert.deepEqual(v.kapilar,{});assert.equal(v.iller['EDİRNE'].fiyat,90.4);
  bozuk=new Set([KAYNAKLAR.il]);saat=7*3600*1000;
  v=await (await h(new Request('https://x/yakit'))).json();
  assert.deepEqual(v.eksik,[]);assert.equal(v.kapilar['KAPIKULE'],51.26);assert.equal(v.iller['EDİRNE'].fiyat,90.4,'eski il verisi korunur');
});
test('hiçbir kaynak yoksa 503; yalnız GET kabul edilir',async()=>{
  const h=hazirla('https://ornek.test',async()=>{throw Error('ağ')});
  assert.equal((await h(new Request('https://x/yakit'))).status,503);
  assert.equal((await h(new Request('https://x/yakit',{method:'POST'}))).status,405);
  assert.equal((await h(new Request('https://x/yakit',{method:'OPTIONS'}))).status,204);
});
