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
 'platform.sahip@example.com':null,
};
const firmalar={aras:{id:'f-aras',ad:'ARAS NAKLİYAT',kod:'aras',paket:'standart',arac_siniri:50,durum:'etkin',deneme_bitis:'2026-01-01',acik:true},batum:{id:'f-batum',ad:'BATUM LOJİSTİK',kod:'batum',paket:'filo',arac_siniri:120,durum:'deneme',deneme_bitis:new Date(Date.now()+5*86400000).toISOString().slice(0,10),acik:true}};
const SAHIP='platform.sahip@example.com';
const izlemeler=new Map();
const ilk=()=>new Map([['ana|#tum',{veri:'{"version":1,"companyId":"demo-a"}',surum:1}],['ana/branches|#sira',{veri:'["b1"]',surum:1}],['ana/branches|b1',{veri:'{"id":"b1","name":"MERKEZ","city":"MERKEZ","archived":false}',surum:1}]]);
const depo={aras:ilk(),batum:ilk()},yazmalar=[],hesapCagrilari=[];
let kurKapali=false,yakitKapali=false;
const okundu={},takipCagrilari=[],degisiklikler=[];let takipKapali=false;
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
     if(g.islem==='firma_ac'){
       if(eposta!==SAHIP)return r.fulfill({status:403,json:{}});
       if(firmalar[g.kod])return r.fulfill({status:409,json:{}});
       firmalar[g.kod]={id:'f-'+g.kod,ad:g.ad,kod:g.kod,paket:g.paket,arac_siniri:g.arac_siniri,durum:'deneme',deneme_bitis:new Date(Date.now()+g.deneme_gun*86400000).toISOString().slice(0,10),acik:true};
       depo[g.kod]=ilk();
       hesaplar[g.kod+'.'+g.kullanici_adi+'@example.com']={firma:g.kod,uye:{ad_soyad:g.ad_soyad,kullanici_adi:g.kullanici_adi,rol:'yonetici',ekranlar:[],yazar:true},yazilan:HEPSI,okunan:HEPSI};
       hesapCagrilari.push('firma_ac:'+g.kod);
       return r.fulfill({json:{tamam:true}});
     }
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
   if(name==='yakit')return yakitKapali?r.fulfill({status:503,json:{}}):r.fulfill({json:{tarih:{il:'2026-12-24',kapi:'2026-12-29',ulke:'2026-12-21'},iller:{'EDİRNE':{fiyat:90.4,ilceler:{}},'İSTANBUL':{fiyat:89.2,ilceler:{'KADIKOY':89}}},kapilar:{'KAPIKULE':51.26,'HAMZABEYLİ':51.25},ulkeler:{BG:{ad:'BULGARİSTAN',fiyat:1.668,tarih:'2026-12-21'},DE:{ad:'ALMANYA',fiyat:2.078,tarih:'2026-12-21'}},eksik:[]}});
   if(name==='izleme_bilgisi'){
     const b=izlemeler.get(r.request().postDataJSON().p_kod);
     if(!b||b.iptal)return r.fulfill({json:null});
     const al=(alan,k)=>JSON.parse(depo[b.firma].get(alan+'|'+k)?.veri??'null'),t=al('ana/trips',b.sefer);
     return r.fulfill({json:{firma:firmalar[b.firma].ad,sefer_no:t.code,durum:t.status,tarih:t.date,cikis:t.origin,varis:t.destination,plaka:al('ana/vehicles',t.vehicleId)?.plate,guncellendi:new Date().toISOString(),gecerlilik:new Date(Date.now()+30*86400000).toISOString(),yukler:t.orderIds.map(id=>al('ana/orders',id)).map(o=>({no:o.code,cikis:o.origin,varis:o.destination,teslim:o.delivery??null}))}});
   }
   if(name==='izleme_olustur'){
     const g=r.request().postDataJSON();
     if(!h?.yazilan.includes('ana/trips')||!depo[h.firma].has('ana/trips|'+g.p_sefer))return r.fulfill({status:400,json:{}});
     const kod=Array.from({length:64},()=>'abcdef0123456789'[Math.floor(Math.random()*16)]).join('');
     izlemeler.set(kod,{firma:h.firma,sefer:g.p_sefer,iptal:false});
     return r.fulfill({json:kod});
   }
   if(name==='izleme_iptal'){
     const g=r.request().postDataJSON();let n=0;
     for(const b of izlemeler.values())if(h&&b.firma===h.firma&&b.sefer===g.p_sefer&&!b.iptal){b.iptal=true;n++}
     return r.fulfill({json:n});
   }
   // otomatik T1/T2 takibi: sunucu listeyi firmanın gümrük kayıtlarından kurar; yalnızca gümrük yetkilisi görür
   if(['takip_durum','nt_watch','nt_changes','nt_devices'].includes(name)){
     const yetkili=h&&h.etkin!==false&&h.okunan.includes('mrn');
     if(name==='takip_durum'){
       if(!yetkili)return r.fulfill({status:400,json:{}});
       const g=r.request().postDataJSON()??{};
       if(g.p_okundu!=null)okundu[eposta]=Math.max(okundu[eposta]??0,g.p_okundu);
       takipCagrilari.push(eposta+':'+(g.p_okundu??''));
       return r.fulfill({json:{firma:firmalar[h.firma].id,okundu:okundu[eposta]??0,duzenler:h.yazilan.includes('mrn'),son_basari:takipKapali?null:new Date().toISOString(),anahtar:'ORNEK-ANAHTAR'}});
     }
     if(!yetkili||name==='nt_devices')return r.fulfill({json:[]});
     const liste=JSON.parse(depo[h.firma].get('mrn|#tum')?.veri??'[]').filter(x=>!x.example);
     const belgeler=liste.map(x=>({id:h.firma+'-'+x.number,company:firmalar[h.firma].id,branch:firmalar[h.firma].id,kind:x.kind,mrn:x.number,active:!x.archived&&!x.proof&&x.auto!==false,checked:'2026-12-29T09:00:00Z',result:'ok',events:[{utc:'2026-12-29T08:00Z',raw:'Released at departure',state:'HAREKET İZNİ VERİLDİ',country:'TÜRKİYE',code:'TR'}]}));
     if(name==='nt_watch')return r.fulfill({json:belgeler});
     return r.fulfill({json:degisiklikler.filter(d=>d.firma===h.firma&&d.id>(okundu[eposta]??0)&&belgeler.some(x=>x.id===d.doc)).sort((x,y)=>y.id-x.id).map(({id,doc,movement})=>({id,doc,movement}))});
   }
   if(name==='platformdayim')return r.fulfill({json:eposta===SAHIP});
   if(name==='firmalar')return eposta===SAHIP?r.fulfill({json:Object.values(firmalar).sort((a,b)=>a.ad.localeCompare(b.ad,'tr'))}):r.fulfill({json:Object.values(firmalar).filter(f=>f.kod===h?.firma)});
   if(name==='platform_firma_guncelle'){
     if(eposta!==SAHIP)return r.fulfill({status:400,json:{}});
     const g=r.request().postDataJSON(),f=Object.values(firmalar).find(f=>f.id===g.p_firma);
     if(g.p_durum)f.durum=g.p_durum;if(g.p_deneme_bitis)f.deneme_bitis=g.p_deneme_bitis;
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
 // ana adreste tanıtım sayfası açılır; GİRİŞ YAP mevcut giriş ekranına götürür, geri dönülebilir, döngü olmaz
 await p.waitForURL(/tanitim\.html$/);
 await p.waitForSelector('header .login');
 assert.match(await p.locator('h1').first().textContent(),/FİLONUZ/);
 assert.equal(await p.locator('footer .tab').count(),6,'6 tanıtım sahnesi');
 assert.equal(await p.locator('#ekranlar .list button').count(),8,'8 örnek ekran');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'tanıtım sayfası yana taşıyor');
 assert.ok(await p.evaluate(()=>{const m=document.querySelector('.art.on img');return m.complete&&m.naturalWidth>1000}),'ilk sahne görseli yüklenmedi');
 await p.waitForTimeout(900);
 await p.screenshot({path:`${out}/site-${width}.png`});
 await p.locator('header .login').click();
 await p.waitForSelector('#ntPassword');
 assert.equal(new URL(p.url()).search,'','giriş adresi temiz kalmalı');
 await p.reload({waitUntil:'commit'});await p.waitForSelector('#ntPassword');
 await p.click('#ntLogin .ntDon');
 await p.waitForSelector('header .login');
 await p.goto(base,{waitUntil:'commit'});await p.waitForURL(/tanitim\.html$/);
 await p.locator('.last a[href="./?giris"]').click();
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
 // oturumu açık kullanıcı ana adreste ve tanıtım sayfasındaki GİRİŞ YAP ile doğrudan programa girer
 await p.goto(base,{waitUntil:'commit'});await p.waitForSelector('.workspace');
 assert.doesNotMatch(p.url(),/tanitim/);
 await p.goto(base+'/tanitim.html');await p.locator('header .login').click();
 await p.waitForSelector('#ntBar');await p.waitForSelector('.workspace');
 assert.equal(await p.locator('#ntPassword').count(),0,'oturumu açık kullanıcıya giriş ekranı gösterilmemeli');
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
 // tek ekrandan sefer açılır, sonra yakıt gideri kapı fiyatıyla kendiliğinden hesaplanır
 assert.equal(await anaYaz(`d.vehicles.push({id:'v-${width}',plate:'34 TST ${width}',trailer:'34 TST 1',branch:'MERKEZ',carrierId:null,capacity:24,inspection:'2027-12-01',insurance:'2027-12-01',driverId:'d-${width}'});d.drivers.push({id:'d-${width}',name:'ÖRNEK SÜRÜCÜ ${width}',branch:'MERKEZ',carrierId:null,licence:'CE',expiry:'2027-12-01',healthExpiry:'2027-12-01'})`),'tamam');
 await kaydedildi();
 await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
 await p.goto(base+'/index.html#trips');await p.waitForSelector('.workspace');
 await p.getByRole('button',{name:'YENİ SEFER',exact:true}).click();
 const qs=p.locator('#quick-form');
 await qs.getByLabel('MÜŞTERİ',{exact:true}).selectOption('c-'+width);
 await qs.getByLabel('NEREDEN').fill('istanbul');await qs.getByLabel('NEREYE').fill('sofya');
 await qs.getByLabel('AĞIRLIK / TON').fill('10');await qs.getByLabel('MÜŞTERİ ÜCRETİ').fill('3000');
 await qs.getByLabel('PARA BİRİMİ',{exact:true}).selectOption('EUR');
 await qs.getByLabel('PLAKA').selectOption('v-'+width);
 assert.equal(await qs.getByLabel('SÜRÜCÜ',{exact:true}).inputValue(),'d-'+width,'plakanın sürücüsü kendiliğinden gelmeli');
 assert.equal(await qs.locator('#qs-rate').textContent(),'1 EUR = 60.1234 TL · 1 USD = 51.6761 TL','günün kuru formda');
 await qs.getByRole('button',{name:'SEFERİ AÇ'}).click();
 await p.getByRole('dialog').getByText('SIRADAKİ ADIMLAR').waitFor();
 await kaydedildi();
 await p.getByRole('dialog').getByRole('button',{name:'KAPAT'}).last().click();
 await p.goto(base+'/index.html#finance');await p.waitForSelector('.workspace');
 await p.getByRole('button',{name:'YAKIT FİYATLARI'}).click();
 const yf=p.locator('#fuel-form');
 assert.match(await yf.locator('.fuel-row[data-ad="KAPIKULE"]').textContent(),/51,26 TL.*29\.12\.2026/);
 assert.match(await yf.locator('.fuel-row[data-ad="EDİRNE"]').textContent(),/90,40 TL/);
 assert.match(await yf.locator('.fuel-row[data-ad="İSTANBUL / KADIKOY"]').textContent(),/89,00 TL/);
 assert.match(await yf.locator('.fuel-row[data-ad="BULGARİSTAN"]').textContent(),/1,668 EUR/);
 await yf.locator('#fuel-search').fill('habur');
 assert.equal(await yf.locator('.fuel-row:visible').count(),1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'yakıt listesi taşıyor');
 await yf.getByLabel('HABUR LİTRE FİYATI').fill('47.5');
 await p.screenshot({path:`${out}/yakit-liste-${width}.png`});
 await yf.getByRole('button',{name:'ELLE FİYATLARI KAYDET'}).click();
 await kaydedildi();
 await p.getByRole('button',{name:'GİDER EKLE'}).click();
 const gf=p.locator('#expense-form');
 await gf.getByLabel('YAKIT ALINAN YER').selectOption('kapi:KAPIKULE');
 assert.equal(await gf.getByLabel('LİTRE FİYATI').inputValue(),'51.26');
 await gf.getByLabel('LİTRE',{exact:true}).fill('400');
 assert.equal(await gf.getByLabel('TUTAR').inputValue(),'20504');assert.equal(await gf.getByLabel('PARA BİRİMİ').inputValue(),'TRY');
 await gf.getByLabel('YAKIT ALINAN YER').selectOption('ulke:BULGARİSTAN');
 assert.equal(await gf.getByLabel('TUTAR').inputValue(),'667.2');assert.equal(await gf.getByLabel('PARA BİRİMİ').inputValue(),'EUR');
 await gf.getByLabel('YAKIT ALINAN YER').selectOption('kapi:HABUR');
 assert.equal(await gf.getByLabel('LİTRE FİYATI').inputValue(),'47.5','elle girilen kapı fiyatı gelmeli');
 await gf.getByLabel('YAKIT ALINAN YER').selectOption('kapi:KAPIKULE');
 await p.screenshot({path:`${out}/yakit-gider-${width}.png`});
 await gf.getByLabel('GİDER TÜRÜ').selectOption('BAKIM');
 assert.equal(await gf.locator('.fuel-only:visible').count(),0,'yakıt alanları yalnız yakıt giderinde görünür');
 await gf.getByLabel('GİDER TÜRÜ').selectOption('YAKIT');
 await gf.getByRole('button',{name:'GİDERİ KAYDET'}).click();
 await kaydedildi();
 assert.match(await p.locator('main').textContent(),/YAKIT · KAPIKULE SINIR KAPISI · 400 LT × 51,26 TL/);
 // müşteri izleme bağlantısı: karttan üretilir, girişsiz açılır, yalnızca durumu gösterir, kapatılınca çalışmaz
 await p.goto(base+'/index.html#trips');await p.waitForSelector('.workspace');
 await p.locator('main [data-detail-trip]').first().click();
 const kart=p.getByRole('dialog');
 await kart.getByRole('tab',{name:'EVRAK'}).click();
 await kart.getByRole('button',{name:'BAĞLANTI OLUŞTUR'}).click();
 const adres=await kart.getByLabel('İZLEME BAĞLANTISI').inputValue();
 assert.match(adres,new RegExp('^'+base.replaceAll('.','\\.')+'/izle\\.html\\?k=[a-z0-9]{64}$'));
 assert.match(decodeURIComponent(await kart.getByRole('link',{name:'WHATSAPP İLE GÖNDER'}).getAttribute('href')),/İSTANBUL → SOFYA SEFERİNİZİN DURUMUNU BURADAN İZLEYEBİLİRSİNİZ: http/);
 assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth),'kart taşıyor');
 await p.waitForTimeout(300);await p.screenshot({path:`${out}/izleme-kart-${width}.png`});
 const musteri=await (await b.newContext({viewport:{width,height:900},deviceScaleFactor:2})).newPage();
 await musteri.route('**/*',r=>{const u=new URL(r.request().url());return u.href.startsWith(base)?r.continue():u.pathname.endsWith('/izleme_bilgisi')?r.fulfill({json:(()=>{const x=izlemeler.get(r.request().postDataJSON().p_kod);if(!x||x.iptal)return null;const al=(alan,k)=>JSON.parse(depo[x.firma].get(alan+'|'+k)?.veri??'null'),t=al('ana/trips',x.sefer);return {firma:firmalar[x.firma].ad,sefer_no:t.code,durum:t.status,tarih:t.date,cikis:t.origin,varis:t.destination,plaka:al('ana/vehicles',t.vehicleId)?.plate,guncellendi:new Date().toISOString(),gecerlilik:new Date(Date.now()+30*86400000).toISOString(),yukler:t.orderIds.map(id=>al('ana/orders',id)).map(o=>({no:o.code,cikis:o.origin,varis:o.destination,teslim:o.delivery??null}))}})()}):r.abort()});
 const musteriHata=[];musteri.on('pageerror',e=>musteriHata.push(e.message));
 await musteri.goto(adres);
 await musteri.waitForSelector('.iz-durum');
 const sayfa=await musteri.locator('main').innerText();
 assert.match(sayfa,/ARAS NAKLİYAT/);assert.match(sayfa,/SF-\d+/);assert.match(sayfa,/İSTANBUL → SOFYA/);assert.match(sayfa,/34 TST \d+/);assert.match(sayfa,/PLANLANDI/);
 assert.doesNotMatch(sayfa,/3\.?000|ACME|ÖRNEK SÜRÜCÜ|EUR|₺|€/,'fiyat, müşteri ve sürücü görünmemeli');
 assert.equal(await musteri.locator('#ntLogin,#ntBar').count(),0,'giriş istenmez');
 assert.ok(await musteri.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'izleme sayfası taşıyor');
 await musteri.evaluate(()=>document.fonts.ready);await musteri.screenshot({path:`${out}/izleme-${width}.png`});
 await musteri.goto(base+'/izle.html?k='+'a'.repeat(64));
 await musteri.waitForSelector('.iz-yok');
 assert.match(await musteri.locator('main').innerText(),/BAĞLANTI GEÇERSİZ YA DA SÜRESİ DOLMUŞ/);
 await musteri.goto(base+'/izle.html?k=<script>');
 await musteri.waitForSelector('.iz-yok');
 await kart.getByRole('button',{name:'BAĞLANTILARI KAPAT'}).click();
 await p.waitForFunction(()=>document.querySelector('#tc-track-out')?.textContent==='1 BAĞLANTI KAPATILDI.');
 await musteri.goto(adres);await musteri.waitForSelector('.iz-yok');
 assert.deepEqual(musteriHata,[],'izleme sayfası hatası');
 await musteri.context().close();
 await kart.getByRole('button',{name:'KAPAT'}).last().click();
 // otomatik T1/T2 takibi: telefondan eklenen belge takibe girer, değişiklik bildirimi görünür, okundu işaretlenir
 {
   const no='26TR0000000000'+String(width).padStart(4,'0');
   await p.goto(base+'/telefon.html');await p.waitForSelector('#remote:not([hidden])');
   await p.fill('#number',no);await p.click('#add button');
   await p.waitForFunction(n=>document.querySelector('#docs').textContent.includes(n),no);
   assert.match(await p.locator('#docs').textContent(),new RegExp('MERKEZ · T1 · '+no+' · HAREKET İZNİ VERİLDİ'));
   assert.equal(await p.locator('#docs button').first().textContent(),'TAKİBİ DURDUR');
   await p.screenshot({path:`${out}/takip-telefon-${width}.png`});
   degisiklikler.push({id:degisiklikler.length+1,firma:'aras',doc:'aras-'+no,movement:{utc:'2026-12-30T08:00Z',raw:'Arrival notified',state:'VARIŞ BİLDİRİLDİ',country:'ROMANYA',code:'RO'}});
   await p.goto(base+'/mrn.html');
   await p.waitForFunction(()=>/^ARKA PLAN AÇIK · \d+ BELGE/.test(document.querySelector('#watchState').textContent));
   await p.waitForFunction(()=>document.querySelector('#bell').textContent==='BİLDİRİMLER · 1');
   await p.click('#watchButton');
   assert.match(await p.locator('#changes').textContent(),/ROMANYA · VARIŞ BİLDİRİLDİ/);
   await p.screenshot({path:`${out}/takip-mrn-${width}.png`});
   await p.click('#read');
   await p.waitForFunction(()=>document.querySelector('#bell').textContent==='BİLDİRİMLER · 0');
   assert.ok(takipCagrilari.includes('aras.ayse@example.com:'+degisiklikler.length),'okundu işareti sunucuya gitmeli');
   // arka plan çalışmıyorsa ekran bunu söyler
   takipKapali=true;await p.reload();
   await p.waitForFunction(()=>document.querySelector('#watchState').textContent.startsWith('ARKA PLAN DOĞRULANAMADI'));
   takipKapali=false;
 }
 await p.goto(base+'/index.html#finance');await p.waitForSelector('.workspace');
 // fiyat servisi kapalıyken son alınan liste kullanılır
 yakitKapali=true;await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
 await p.getByRole('button',{name:'YAKIT FİYATLARI'}).click();
 assert.match(await p.locator('.fuel-row[data-ad="KAPIKULE"]').textContent(),/51,26 TL/);
 assert.equal(await p.locator('#fuel-form').getByLabel('HABUR LİTRE FİYATI').inputValue(),'47.5','elle fiyat buluttan geri gelmeli');
 await p.getByRole('dialog').getByRole('button',{name:'VAZGEÇ'}).click();
 yakitKapali=false;await p.goto(base+'/index.html');await p.waitForSelector('.workspace');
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
 assert.equal(await p.evaluate(()=>typeof globalThis.ntIzleme),'undefined','seferlerde yetkisi olmayan personel izleme bağlantısı üretemez');
 const sayi=yazmalar.length;
 assert.equal(await anaYaz(`d.vehicles.push({id:'v1',plate:'34 ABC 01'})`),'BU KAYIT İÇİN YETKİNİZ YOK.');
 assert.equal(yazmalar.length,sayi,'yetkisiz yazma sunucuya gitti');
 assert.equal(await anaYaz(`d.customers.push({id:'cp-${width}',name:'PERSONEL ${width}',city:'ADANA',kind:'MÜŞTERİ',archived:false})`),'tamam');
 await kaydedildi();
 await cikis();
 // süresi 7 gün içinde biten firmanın kullanıcısı program içinde uyarı görür; süresiz firma görmez
 firmalar.batum.deneme_bitis=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
 await giris('batum','baran');await p.waitForSelector('.workspace');
 assert.match(await p.textContent('#ntSure'),/KULLANIM SÜRENİZ \d GÜN SONRA BİTİYOR/);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'süre uyarısı taşıyor');
 await p.screenshot({path:`${out}/sure-${width}.png`,clip:{x:0,y:0,width,height:220}});
 await cikis();
 // program sahibi firmaları görür, firma açar, süre uzatır, durdurur
 await giris('platform','sahip');
 await p.waitForSelector('main#team article.firma');
 assert.equal(await p.locator('#ntBar').count(),0,'program sahibi firma ekranlarını görmez');
 const firmaSayisi=await p.locator('main#team article.firma').count();
 assert.match(await p.textContent('main#team .sayilar'),new RegExp(firmaSayisi+'FİRMA'));
 assert.match(await p.textContent('main#team article[data-kod=batum]'),/GÜN KALDI/);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#team').scrollWidth<=innerWidth),'firma listesi taşıyor');
 await p.screenshot({path:`${out}/firmalar-${width}.png`});
 await p.click('main#team >> text=+ FİRMA AÇ');
 const ff=p.locator('main#team form');
 await ff.locator('[name=ad]').fill('Çınar Lojistik '+width);await ff.locator('[name=kod]').fill(' CINAR'+width+' ');
 await ff.locator('[name=sure]').selectOption('182');
 await ff.locator('[name=ad_soyad]').fill('Deniz Çınar');await ff.locator('[name=kullanici_adi]').fill('Deniz');
 await ff.locator('[name=sifre]').fill('kisa');
 await p.evaluate(()=>document.querySelector('main#team form').noValidate=true);
 await ff.locator('[type=submit]').click();
 assert.match(await ff.locator('output[role=alert]').textContent(),/ŞİFRE EN AZ 12/);
 await ff.locator('[name=sifre]').fill('ORNEK-SIFRE-123');
 await p.screenshot({path:`${out}/firma-ac-${width}.png`});
 await ff.locator('[type=submit]').click();
 await p.waitForFunction(()=>document.querySelector('main#team output')?.textContent.startsWith('FİRMA AÇILDI'));
 assert.equal(await p.locator('main#team article.firma').count(),firmaSayisi+1);
 assert.match(await p.textContent(`main#team article[data-kod=cinar${width}]`),/18[12] GÜN KALDI/);
 // aynı kod ikinci kez açılamaz
 await p.click('main#team >> text=+ FİRMA AÇ');
 await ff.locator('[name=ad]').fill('Başka');await ff.locator('[name=kod]').fill('cinar'+width);
 await ff.locator('[name=ad_soyad]').fill('Başka Kişi');await ff.locator('[name=kullanici_adi]').fill('baska');await ff.locator('[name=sifre]').fill('ORNEK-SIFRE-123');
 await ff.locator('[type=submit]').click();
 await p.waitForFunction(()=>document.querySelector('main#team form output[role=alert]')?.textContent.startsWith('BU FİRMA KODU KULLANILIYOR'));
 await ff.getByRole('button',{name:'VAZGEÇ'}).click();
 await p.waitForSelector('main#team article.firma');
 const onceBitis=firmalar.batum.deneme_bitis;
 await p.click('main#team article[data-kod=batum] >> text=+ 1 AY');
 await p.waitForFunction(()=>document.querySelector('main#team output')?.textContent.startsWith('SÜRE UZATILDI'));
 assert.equal(Math.round((Date.parse(firmalar.batum.deneme_bitis)-Date.parse(onceBitis))/86400000),30,'süre kalan günün üstüne eklenmeli');
 p.once('dialog',d=>d.accept());
 await p.click(`main#team article[data-kod=cinar${width}] >> text=DURDUR`);
 await p.waitForFunction(()=>document.querySelector('main#team output')?.textContent.startsWith('DURDURULDU'));
 assert.equal(firmalar['cinar'+width].durum,'durduruldu');
 await p.click(`main#team article[data-kod=cinar${width}] >> text=YENİDEN AÇ`);
 await p.waitForFunction(()=>document.querySelector('main#team output')?.textContent.startsWith('YENİDEN AÇILDI'));
 await p.click('main#team header button');
 await p.waitForSelector('#ntPassword');
 // yeni firmanın yöneticisi kendi boş firmasına girer
 await giris('cinar'+width,'deniz');await p.waitForSelector('.workspace');
 assert.match(await p.textContent('#ntBar b'),/Çınar Lojistik/);
 assert.equal(await p.evaluate(async()=>{const {storage}=await import('./src/bridge.js');return JSON.parse(storage.getItem('nakliye.preview.v1')).customers.length}),0,'yeni firma boş başlamalı');
 await cikis();
 // firma yöneticisi program sahibinin işlemlerini yapamaz
 await giris('aras','ayse');await p.waitForSelector('.workspace');
 assert.equal(await p.evaluate(async()=>{const m=await import('./src/nt-public.js');const r=await fetch(m.url+'/rest/v1/rpc/platform_firma_guncelle',{method:'POST',headers:{apikey:m.key,Authorization:'Bearer ORNEK.aras.ayse@example.com','Content-Type':'application/json'},body:JSON.stringify({p_firma:'f-batum',p_durum:'durduruldu'})});return r.status}),400);
 assert.equal(firmalar.batum.durum,'deneme');
 await cikis();
 assert.deepEqual(errors,[],'sayfa hatası');
 await c.close();
}
console.log('GİRİŞ VE DEPO DOĞRULAMASI GEÇTİ ·',yazmalar.length,'yazma');
}catch(e){hatasiz=false;console.error('BAŞARISIZ:',e.message,'\n',globalThis.sonHatalar,'\n',await globalThis.sonSayfa?.evaluate(()=>document.body.innerText.slice(0,300)).catch(()=>''))}
finally{await b.close();server.close()}
process.exit(hatasiz?0:1);
