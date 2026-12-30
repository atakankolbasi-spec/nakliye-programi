import test from 'node:test';
import assert from 'node:assert/strict';
import {izleKod,izleGorunum,izleAdres,izleMesaj} from './izle.js';

const KOD='a'.repeat(64);
const bilgi={firma:'Aras Nakliyat',sefer_no:'SF-1052',durum:'YOLDA',tarih:'2026-12-29',cikis:'İSTANBUL',varis:'BERLİN',plaka:'34 NKS 360',
 guncellendi:'2026-12-29T10:05:00Z',gecerlilik:'2027-01-28T10:00:00Z',
 yukler:[{no:'SP-2010',cikis:'İSTANBUL',varis:'SOFYA',teslim:'TESLİM EDİLDİ'},{no:'SP-2011',cikis:'İSTANBUL',varis:'BERLİN',teslim:null}]};

test('adresten kod yalnızca 64 karakterlik harf-rakamsa okunur',()=>{
 assert.equal(izleKod('?k='+KOD),KOD);
 assert.equal(izleKod('?k='+KOD.toUpperCase()),null);
 assert.equal(izleKod('?k=kisa'),null);
 assert.equal(izleKod('?k='+'a'.repeat(63)+'<'),null);
 assert.equal(izleKod(''),null);
});
test('bağlantı adresi ve müşteriye gidecek mesaj',()=>{
 assert.equal(izleAdres('https://ornek.test/app/index.html#trips',KOD),'https://ornek.test/app/izle.html?k='+KOD);
 assert.equal(izleMesaj('SF-1052','İSTANBUL','BERLİN','https://ornek.test/izle.html?k='+KOD),'SF-1052 · İSTANBUL → BERLİN SEFERİNİZİN DURUMUNU BURADAN İZLEYEBİLİRSİNİZ: https://ornek.test/izle.html?k='+KOD);
});
test('görünüm: durum adımı, güzergâh, plaka ve yükler',()=>{
 const g=izleGorunum(bilgi);
 assert.match(g,/SF-1052/);assert.match(g,/İSTANBUL<\/span> → <span>BERLİN/);assert.match(g,/34 NKS 360/);
 assert.match(g,/<li class="now" aria-current="step">YOLDA<\/li>/);
 assert.equal((g.match(/class="done"/g)||[]).length,2,'önceki iki adım tamam');
 assert.match(g,/SP-2010[\s\S]*TESLİM EDİLDİ/);
 assert.match(g,/SP-2011[\s\S]*YOLDA/,'teslim bilgisi olmayan yük seferin durumunu gösterir');
 assert.match(g,/ARAS NAKLİYAT/);
 assert.match(g,/29\.12\.2026/);
});
test('görünüm: teslim edilen seferde bütün yükler teslim görünür',()=>{
 const g=izleGorunum({...bilgi,durum:'TESLİM EDİLDİ'});
 assert.match(g,/<li class="now" aria-current="step">TESLİM EDİLDİ<\/li>/);
 assert.doesNotMatch(g,/SP-2011[\s\S]*YOLDA/);
});
test('görünüm: gelen metin sayfaya kod olarak karışmaz',()=>{
 const g=izleGorunum({...bilgi,firma:'<img src=x onerror=alert(1)>',plaka:'"><script>',yukler:[{no:'<b>',cikis:'A',varis:'B',teslim:'<i>'}]});
 assert.doesNotMatch(g,/<img|<script/);
 assert.match(g,/&lt;b&gt;/);assert.match(g,/&lt;İMG/);
});
test('görünüm: bilgi yoksa ya da eksikse açık bir uyarı',()=>{
 for(const kotu of [null,undefined,{},{durum:'BİLİNMEYEN'},'metin'])assert.match(izleGorunum(kotu),/BAĞLANTI GEÇERSİZ YA DA SÜRESİ DOLMUŞ/);
});
