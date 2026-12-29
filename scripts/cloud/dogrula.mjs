// Çok firmalı giriş ve kayıt deposunu gerçek tarayıcıda, taklit sunucuyla dener. Gerçek servise bağlanmaz.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const folder=resolve('site'),out=process.argv[2]||'test-results';
await mkdir(out,{recursive:true});
const tur={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
   const path=new URL(req.url,'http://localhost').pathname;
   const file=resolve(folder,'.'+(path==='/'?'/index.html':path));
   if(!file.startsWith(folder))throw Error();
   res.writeHead(200,{'Content-Type':tur[extname(file)]||'application/octet-stream'});
   res.end(await readFile(file));
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const HEPSI=['ana','ana/branches','ana/activity','ana/orders','ana/trips','ana/routeDetails','ana/vehicles','ana/drivers','ana/customers','ana/carriers','ana/expenses','ana/payments','v5','mrn','watchId','trial.*'];
const hesaplar={
 'aras.ayse@example.com':{firma:'aras',uye:{ad_soyad:'AYŞE ARAS',kullanici_adi:'ayse',rol:'yonetici',ekranlar:[],yazar:true},yazilan:HEPSI,okunan:HEPSI},
 'aras.ali@example.com':{firma:'aras',uye:{ad_soyad:'ALİ ARAS',kullanici_adi:'ali',rol:'personel',ekranlar:['siparisler','musteriler'],yazar:true},yazilan:['ana/activity','ana/orders','ana/customers','ana/routeDetails'],okunan:['ana','ana/branches','ana/activity','ana/orders','ana/customers','ana/trips','ana/routeDetails']},
 'batum.baran@example.com':{firma:'batum',uye:{ad_soyad:'BARAN BATUM',kullanici_adi:'baran',rol:'yonetici',ekranlar:[],yazar:true},yazilan:HEPSI,okunan:HEPSI},
 'aras.eski@example.com':null,
};
const firmalar={aras:{ad:'ARAS NAKLİYAT',kod:'aras',durum:'etkin',acik:true},batum:{ad:'BATUM LOJİSTİK',kod:'batum',durum:'etkin',acik:true}};
const ilk=()=>new Map([['ana|#tum',{veri:'{"version":1,"companyId":"demo-a"}',surum:1}],['ana/branches|#sira',{veri:'["b1"]',surum:1}],['ana/branches|b1',{veri:'{"id":"b1","name":"MERKEZ","city":"MERKEZ","archived":false}',surum:1}]]);
const depo={aras:ilk(),batum:ilk()},yazmalar=[];
const b=await chromium.launch();
let hatasiz=true;
try{
for(const width of [390,1440]){
 const c=await b.newContext({viewport:{width,height:900},deviceScaleFactor:2});
 const p=await c.newPage();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));globalThis.sonHatalar=errors;globalThis.sonSayfa=p;
 p.setDefaultTimeout(9000);
 await p.route('**/*',async r=>{
   const u=r.request().url();
   if(u.startsWith(base))return r.continue();
   const url=new URL(u),name=url.pathname.split('/').at(-1);
   if(!url.hostname.endsWith('.supabase.co'))return r.abort();
   if(name==='token'){
     const g=r.request().postDataJSON();
     if(g.password!=='ORNEK-SIFRE-123'||!Object.hasOwn(hesaplar,g.email))return r.fulfill({status:400,json:{}});
     return r.fulfill({json:{access_token:'ORNEK.'+g.email,refresh_token:'x',expires_in:3600}});
   }
   if(name==='logout')return r.fulfill({status:204,body:''});
   const eposta=(r.request().headers().authorization||'').replace('Bearer ORNEK.',''),h=hesaplar[eposta];
   if(name==='depo_durum')return r.fulfill({json:h?{firma:firmalar[h.firma],uye:h.uye,okunan:h.okunan,yazilan:h.yazilan}:null});
   if(!h)return r.fulfill({json:[]});
   const satir=depo[h.firma];
   if(name==='depo_oku')return r.fulfill({json:[...satir].filter(([k])=>h.okunan.includes(k.split('|')[0])).map(([k,v])=>({alan:k.split('|')[0],kayit:k.split('|')[1],veri:JSON.parse(v.veri),surum:v.surum}))});
   if(name==='depo_yaz'){
     const d=r.request().postDataJSON().p_degisiklikler;
     yazmalar.push({eposta,d});
     assert.ok(d.every(x=>h.yazilan.includes(x.alan)),'yetkisiz alan sunucuya gitti');
     const cakisma=d.filter(x=>x.kayit!=='#sira'&&x.alan!=='ana/activity'&&(satir.get(x.alan+'|'+x.kayit)?.surum??0)!==x.surum);
     if(cakisma.length)return r.fulfill({json:{cakisma:cakisma.map(x=>({alan:x.alan,kayit:x.kayit}))}});
     return r.fulfill({json:{surumler:d.map(x=>{const k=x.alan+'|'+x.kayit;if(x.veri===null){satir.delete(k);return{alan:x.alan,kayit:x.kayit,surum:0}}const surum=(satir.get(k)?.surum??0)+1;satir.set(k,{veri:JSON.stringify(x.veri),surum});return{alan:x.alan,kayit:x.kayit,surum}})}});
   }
   return r.fulfill({status:404,json:{}});
 });
 const giris=async(firma,ad,sifre='ORNEK-SIFRE-123')=>{
   await p.fill('#ntFirm',firma);await p.fill('#ntUser',ad);await p.fill('#ntPassword',sifre);await p.press('#ntPassword','Enter');
 };
 const cikis=async()=>{await p.click('#ntBar button');await p.waitForSelector('#ntPassword')};
 const anaYaz=fn=>p.evaluate(async src=>{
   const {storage}=await import('./src/bridge.js'),k='nakliye.preview.v1',d=JSON.parse(storage.getItem(k));
   try{new Function('d',src)(d);storage.setItem(k,JSON.stringify(d));return 'tamam'}catch(e){return e.message}
 },fn);
 const kaydedildi=()=>p.waitForFunction(()=>document.querySelector('#ntBar span').textContent==='BULUTA KAYDEDİLDİ');

 await p.goto(base,{waitUntil:'commit'});
 await p.waitForSelector('#ntPassword');
 await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:`${out}/giris-${width}.png`});
 assert.ok(await p.evaluate(()=>document.querySelector('#ntLogin').scrollWidth<=innerWidth),'giriş ekranı taşıyor');
 // yanlış firma kodu, yanlış şifre, geçersiz biçim
 await giris('yokfirma','ayse');
 await p.waitForSelector('#ntLogin output:not(:empty)');
 assert.equal(await p.locator('#ntBar').count(),0);
 await giris('aras','ayse','YANLIS');
 await p.waitForFunction(()=>document.querySelector('#ntPassword')?.value===''&&!document.querySelector('#ntLogin button').disabled);
 await giris('ARAS; DROP','ayse');
 await p.waitForFunction(()=>!document.querySelector('#ntLogin button').disabled);
 assert.equal(await p.locator('#ntBar').count(),0);
 // kapatılmış / firmasız hesap
 await giris('aras','eski');
 await p.waitForFunction(()=>document.querySelector('#ntLogin h1')?.textContent==='HESABINIZ ETKİN DEĞİL');
 await p.click('#ntLogin button');
 await p.waitForSelector('#ntPassword');
 // yönetici girer (büyük harf ve boşluk düzeltilir)
 await giris(width===390?' ARAS ':'aras',width===390?'AYŞE'.replace('Ş','s'):'ayse');
 await p.waitForSelector('#ntBar');await p.waitForSelector('.workspace');
 assert.match(await p.textContent('#ntBar b'),/ARAS NAKLİYAT · AYŞE ARAS/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'ana ekran taşıyor');
 const once=yazmalar.length;
 assert.equal(await anaYaz(`d.customers.push({id:'c-${width}',name:'ACME ${width}',city:'İZMİR',kind:'MÜŞTERİ',archived:false})`),'tamam');
 await kaydedildi();
 assert.deepEqual(yazmalar.slice(once).flatMap(y=>y.d.map(x=>x.alan+'|'+x.kayit)).sort(),[`ana/customers|#sira`,`ana/customers|c-${width}`],'ilk kayıtta da yalnızca değişen kayıtlar gitmeli');
 const ikinci=yazmalar.length;
 assert.equal(await anaYaz(`d.carriers.push({id:'k-${width}',name:'HIZLI ${width}',city:'BURSA',terms:'30 GÜN',archived:false})`),'tamam');
 await kaydedildi();
 assert.deepEqual(yazmalar.slice(ikinci).flatMap(y=>y.d.map(x=>x.alan+'|'+x.kayit)).sort(),[`ana/carriers|#sira`,`ana/carriers|k-${width}`],'yalnızca değişen kayıtlar gitmeli');
 await p.reload({waitUntil:'commit'});
 await p.waitForSelector('.workspace');
 assert.ok(await p.evaluate(async w=>{const {storage}=await import('./src/bridge.js');return JSON.parse(storage.getItem('nakliye.preview.v1')).customers.some(c=>c.id==='c-'+w)},width),'kayıt yeniden açınca gelmedi');
 await p.screenshot({path:`${out}/ana-${width}.png`});
 await cikis();
 // başka firma: Aras kayıtlarını görmez
 await giris('batum','baran');
 await p.waitForSelector('.workspace');
 assert.match(await p.textContent('#ntBar b'),/BATUM LOJİSTİK/);
 assert.equal(await p.evaluate(async()=>{const {storage}=await import('./src/bridge.js');return JSON.parse(storage.getItem('nakliye.preview.v1')).customers.length}),0,'başka firmanın kaydı göründü');
 await cikis();
 // personel: sipariş yazar, araç yazamaz, gider göremez
 await giris('aras','ali');
 await p.waitForSelector('.workspace');
 const sayi=yazmalar.length;
 assert.equal(await anaYaz(`d.vehicles.push({id:'v1',plate:'34 ABC 01'})`),'BU KAYIT İÇİN YETKİNİZ YOK.');
 assert.equal(yazmalar.length,sayi,'yetkisiz yazma sunucuya gitti');
 assert.equal(await anaYaz(`d.customers.push({id:'cp-${width}',name:'PERSONEL ${width}',city:'ADANA',kind:'MÜŞTERİ',archived:false})`),'tamam');
 await kaydedildi();
 await cikis();
 assert.deepEqual(errors,[],'sayfa hatası');
 await c.close();
}
console.log('GİRİŞ VE DEPO DOĞRULAMASI GEÇTİ ·',yazmalar.length,'yazma');
}catch(e){hatasiz=false;console.error('BAŞARISIZ:',e.message,'\n',globalThis.sonHatalar,'\n',await globalThis.sonSayfa?.evaluate(()=>document.body.innerText.slice(0,300)).catch(()=>''))}
finally{await b.close();server.close()}
process.exit(hatasiz?0:1);
