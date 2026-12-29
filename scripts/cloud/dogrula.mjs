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
const depo={aras:ilk(),batum:ilk()},yazmalar=[],hesapCagrilari=[];
let kurKapali=false;
const b=await chromium.launch();
let hatasiz=true;
try{
for(const width of [390,1440]){
 const c=await b.newContext({viewport:{width,height:900},deviceScaleFactor:2});
 const p=await c.newPage();
 // Açılış animasyonu acilis-dogrula.mjs içinde ayrıca denenir; burada görülmüş sayılır.
 await p.addInitScript(()=>sessionStorage.setItem('truck-v8-seen','1'));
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
   if(name==='uyeler')return r.fulfill({json:h?.uye.rol==='yonetici'?Object.entries(hesaplar).filter(([,x])=>x?.firma===h.firma).map(([e,x])=>({kullanici_id:e,subeler:null,etkin:x.etkin!==false,...x.uye})).sort((a,b)=>a.ad_soyad.localeCompare(b.ad_soyad,'tr')):[]});
   if(name==='hesap'){
     const g=r.request().postDataJSON();
     if(h?.uye.rol!=='yonetici')return r.fulfill({status:403,json:{}});
     const e=h.firma+'.'+g.kullanici_adi+'@example.com';
     if(g.islem==='uye_ekle'){
       if(Object.hasOwn(hesaplar,e))return r.fulfill({status:409,json:{}});
       hesaplar[e]={firma:h.firma,uye:{ad_soyad:g.ad_soyad,kullanici_adi:g.kullanici_adi,rol:g.rol,ekranlar:g.ekranlar,yazar:g.yazar},yazilan:g.yazar?['ana/activity','ana/orders','ana/routeDetails']:[],okunan:['ana','ana/branches','ana/activity','ana/orders']};
     }
     hesapCagrilari.push(g.islem+':'+g.kullanici_adi);
     return r.fulfill({json:{tamam:true}});
   }
   if(name==='uye_guncelle'){
     const g=r.request().postDataJSON(),x=hesaplar[g.p_kullanici];
     if(h?.uye.rol!=='yonetici'||x?.firma!==h.firma)return r.fulfill({status:400,json:{}});
     Object.assign(x.uye,{ad_soyad:g.p_ad_soyad,rol:g.p_rol,ekranlar:g.p_ekranlar,yazar:g.p_yazar});x.etkin=g.p_etkin;
     return r.fulfill({status:204,body:''});
   }
   if(name==='kur')return kurKapali?r.fulfill({status:503,json:{}}):r.fulfill({json:{tarih:'2026-12-29',kurlar:{TRY:1,EUR:60.1234,USD:51.6761},kaynak:'TCMB DÖVİZ SATIŞ'}});
   if(name==='depo_durum')return r.fulfill({json:h&&h.etkin!==false?{firma:firmalar[h.firma],uye:h.uye,okunan:h.okunan,yazilan:h.yazilan}:null});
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
 const cikis=async()=>{await p.click('#ntBar [data-cikis]');await p.waitForSelector('#ntPassword')};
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
 // yönetici kullanıcı ekler, düzenler, kapatır
 await giris('aras','ayse');
 await p.waitForSelector('.workspace');
 // günün kuru üst çubukta görünür ve formların hazır değeri olur
 assert.equal(await p.textContent('#ntBar [data-kur]'),'€ 60,1234 · $ 51,6761 · MERKEZ BANKASI 29.12.2026');
 assert.deepEqual(await p.evaluate(()=>import('./src/domain.js').then(m=>({...m.sampleRates}))),{TRY:1,EUR:60.1234,USD:51.6761});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'üst çubuk taşıyor');
 await p.screenshot({path:`${out}/kur-${width}.png`,clip:{x:0,y:0,width,height:Math.min(300,900)}});
 // kur servisi kapalıyken son alınan kur kullanılır ve eski olduğu yazılır
 kurKapali=true;await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
 assert.ok((await p.textContent('#ntBar [data-kur]')).endsWith('· ESKİ KUR'));
 assert.equal(await p.evaluate(()=>import('./src/domain.js').then(m=>m.sampleRates.EUR)),60.1234);
 kurKapali=false;await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
 await p.click('#ntBar >> text=KULLANICILAR');
 await p.waitForSelector('#team article');
 await p.screenshot({path:`${out}/kullanicilar-${width}.png`});
 await p.click('#team >> text=+ KULLANICI EKLE');
 const ad='zeynep'+width;
 await p.fill('#team [name=ad_soyad]','Zeynep Kaya '+width);
 await p.fill('#team [name=kullanici_adi]','ali');
 await p.fill('#team [name=sifre]','ORNEK-SIFRE-123');
 await p.check('#team [name=ekranlar][value=siparisler]');
 await p.click('#team [type=submit]');
 await p.waitForFunction(()=>document.querySelector('#team output[role=alert]').textContent.startsWith('BU KULLANICI ADI'));
 await p.fill('#team [name=kullanici_adi]',ad);
 await p.fill('#team [name=sifre]','kisa');
 await p.click('#team [type=submit]');
 await p.fill('#team [name=sifre]','ORNEK-SIFRE-123');
 await p.check('#team [name=ekranlar][value=finans]');
 await p.check('#team [name=yazar]');
 assert.ok(await p.evaluate(()=>document.querySelector('#team').scrollWidth<=document.querySelector('#team').clientWidth+1),'kullanıcı formu taşıyor');
 await p.evaluate(()=>{document.querySelector('#team').scrollTop=0});
 await p.screenshot({path:`${out}/kullanici-ekle-${width}.png`});
 await p.click('#team [type=submit]');
 await p.waitForFunction(()=>document.querySelector('#team output')?.textContent.startsWith('KAYDEDİLDİ'));
 assert.deepEqual(hesaplar['aras.'+ad+'@example.com'].uye,{ad_soyad:'Zeynep Kaya '+width,kullanici_adi:ad,rol:'personel',ekranlar:['siparisler','finans'],yazar:true});
 // düzenle: yalnızca görür yap ve şifre yenile
 await p.click(`#team article:has-text("${ad}") button`);
 assert.equal(await p.getAttribute('#team [name=kullanici_adi]','readonly'),'');
 await p.uncheck('#team [name=yazar]');
 await p.fill('#team [name=sifre]','YENI-SIFRE-12345');
 await p.click('#team [type=submit]');
 await p.waitForFunction(()=>document.querySelector('#team output')?.textContent.startsWith('KAYDEDİLDİ'));
 assert.equal(hesaplar['aras.'+ad+'@example.com'].uye.yazar,false);
 assert.ok(hesapCagrilari.includes('sifre:'+ad));
 // kendi hesabını kapatamaz
 await p.click('#team article:has-text("ayse") button');
 assert.ok(await p.isDisabled('#team [name=etkin]'));
 await p.click('#team >> text=VAZGEÇ');
 // hesabı kapat: giremez
 await p.click(`#team article:has-text("${ad}") button`);
 await p.uncheck('#team [name=etkin]');
 await p.click('#team [type=submit]');
 await p.waitForFunction(()=>document.querySelector('#team output')?.textContent.startsWith('KAYDEDİLDİ'));
 await p.waitForSelector('#team i.kapali');
 await p.click('#team >> text=KAPAT');
 await cikis();
 await giris('aras',ad);
 await p.waitForFunction(()=>document.querySelector('#ntLogin h1')?.textContent==='HESABINIZ ETKİN DEĞİL');
 await p.click('#ntLogin button');
 await p.waitForSelector('#ntPassword');
 // personel: sipariş yazar, araç yazamaz, gider göremez
 await giris('aras','ali');
 await p.waitForSelector('.workspace');
 assert.equal(await p.locator('#ntBar >> text=KULLANICILAR').count(),0,'personel kullanıcı yönetimini görmemeli');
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
