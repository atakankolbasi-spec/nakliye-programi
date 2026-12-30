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
const AYSE='aras.ayse@example.com';
const SAHIP='platform.sahip@example.com';
const izlemeler=new Map();
const ilk=()=>new Map([['ana|#tum',{veri:'{"version":1,"companyId":"demo-a"}',surum:1}],['ana/branches|#sira',{veri:'["b1"]',surum:1}],['ana/branches|b1',{veri:'{"id":"b1","name":"MERKEZ","city":"MERKEZ","archived":false}',surum:1}]]);
const depo={aras:ilk(),batum:ilk()},yazmalar=[],hesapCagrilari=[];
const YONETIM=['platform_hareket','platform_ozet','platform_odemeler','platform_odeme_ekle','platform_odeme_sil','platform_firma_notu','platform_firma_not_yaz','sohbet_kisi','sohbet_mesaj','platform_sohbet_yanit','platform_sohbet_guncelle','platform_sohbet_sil','asistan_ayar','platform_asistan_ayar_yaz'];
const yeniYonetim=()=>({kurulu:false,cagrilar:[],odemeler:[],notlar:{},ayar:{acik:true,ek_bilgi:'',karsilama:''},
 sohbetler:[{zid:'d0000000-0000-4000-8000-000000000001',ad:'DENİZ ÖRNEK',telefon:'0500 000 00 00',eposta:null,firma:'ÖRNEK LOJİSTİK',dil:'tr',asistan:true,arsiv:false,okunmamis:2,notu:null,son_metin:'DENEMEK İSTİYORUM',son_kim:'m',olusturuldu:'2026-12-29T08:00:00Z',son:'2026-12-29T08:05:00Z'},
   {zid:'d0000000-0000-4000-8000-000000000002',ad:null,telefon:null,eposta:null,firma:null,dil:'en',asistan:true,arsiv:false,okunmamis:0,notu:null,son_metin:'Packages: 1 month 50 €',son_kim:'a',olusturuldu:'2026-12-28T10:00:00Z',son:'2026-12-28T10:01:00Z'}],
 mesajlar:[{id:1,zid:'d0000000-0000-4000-8000-000000000001',kim:'m',metin:'FİYATLAR NEDİR? <b>x</b>',t:'2026-12-29T08:00:00Z'},{id:2,zid:'d0000000-0000-4000-8000-000000000001',kim:'a',metin:'1 AYLIK 50 €.',t:'2026-12-29T08:00:05Z'},{id:3,zid:'d0000000-0000-4000-8000-000000000001',kim:'m',metin:'DENEMEK İSTİYORUM',t:'2026-12-29T08:05:00Z'}]});
let yonetim=yeniYonetim();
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
   // Program sahibi paneli: veritabanı adımı kurulmadan (404) ve kurulduktan sonra.
   if(YONETIM.includes(name)){
     if(eposta!==SAHIP)return r.fulfill(name==='asistan_ayar'?{json:yonetim.ayar}:{status:name.startsWith('platform_')&&r.request().method()==='POST'?400:200,json:[]});
     if(!yonetim.kurulu||(name==='platform_hareket'&&!yonetim.hareketKurulu))return r.fulfill({status:404,json:{code:'PGRST202'}});
     if(name==='platform_hareket'){
       const once=dk=>new Date(Date.now()-dk*60000).toISOString(),kul=Object.entries(hesaplar).filter(([,x])=>x);
       return r.fulfill({json:{kullanicilar:kul.map(([e,x])=>({kullanici_id:e,firma_id:'f-'+x.firma,ad_soyad:x.uye.ad_soyad,kullanici_adi:x.uye.kullanici_adi,rol:x.uye.rol,etkin:x.etkin!==false,
           son_giris:e===AYSE?once(4):e.startsWith('batum.')?once(3*1440):null,son_islem:e===AYSE?once(3):null,islem_bugun:e===AYSE?4:0,islem_7:e===AYSE?9:0})),
         son:[{id:9,firma_id:'f-aras',kullanici_id:AYSE,alan:'ana/orders',islem:'ekle',t:once(3)},{id:8,firma_id:'f-aras',kullanici_id:AYSE,alan:'ana/orders',islem:'ekle',t:once(4)},{id:7,firma_id:'f-aras',kullanici_id:AYSE,alan:'ana/vehicles',islem:'guncelle',t:once(50)},{id:6,firma_id:'f-aras',kullanici_id:AYSE,alan:'mrn',islem:'sil',t:once(70)},{id:5,firma_id:'f-batum',kullanici_id:null,alan:'ana/branches',islem:'ekle',t:once(9*1440)}],
         gunler:[{gun:new Date(Date.now()-86400000).toISOString().slice(0,10),islem:5,kullanici:1},{gun:new Date().toISOString().slice(0,10),islem:4,kullanici:1}],
         bolumler:[{firma_id:'f-aras',alan:'ana/orders',islem:6},{firma_id:'f-aras',alan:'ana/vehicles',islem:2},{firma_id:'f-aras',alan:'mrn',islem:1},{firma_id:'f-batum',alan:'ana/branches',islem:1}]}});
     }
     const g=r.request().method()==='POST'?r.request().postDataJSON():{},bos=()=>r.fulfill({status:204,body:''});
     yonetim.cagrilar.push(name);
     if(name==='platform_ozet')return r.fulfill({json:{firmalar:Object.values(firmalar).map(f=>({id:f.id,uye:Object.values(hesaplar).filter(x=>x?.firma===f.kod&&x.etkin!==false).length,surucu:0,kapali_uye:0,sube:1,kayit:[...depo[f.kod].keys()].filter(k=>!k.endsWith('|#tum')&&!k.endsWith('|#sira')).length,son_hareket:'2026-12-29T09:30:00Z',
       odeme:yonetim.odemeler.filter(o=>o.firma_id===f.id).reduce((t,o)=>({...t,[o.para]:(t[o.para]??0)+o.tutar}),{}),son_odeme:null})),okunmamis:yonetim.sohbetler.filter(k=>k.okunmamis>0&&!k.arsiv).length,sohbet:yonetim.sohbetler.length}});
     if(name==='platform_odemeler')return r.fulfill({json:[...yonetim.odemeler].sort((a,b)=>b.tarih.localeCompare(a.tarih))});
     if(name==='platform_odeme_ekle'){if(!(g.p_tutar>0)||!Object.values(firmalar).some(f=>f.id===g.p_firma))return r.fulfill({status:400,json:{}});yonetim.odemeler.push({id:'o-'+(yonetim.odemeler.length+1)+'-'+Date.now(),firma_id:g.p_firma,tarih:g.p_tarih,tutar:g.p_tutar,para:g.p_para,sure:g.p_sure,notu:g.p_notu});return r.fulfill({json:'ok'})}
     if(name==='platform_odeme_sil'){yonetim.odemeler=yonetim.odemeler.filter(o=>o.id!==g.p_id);return bos()}
     if(name==='platform_firma_notu')return r.fulfill({json:Object.values(yonetim.notlar)});
     if(name==='platform_firma_not_yaz'){yonetim.notlar[g.p_firma]={firma_id:g.p_firma,yetkili:g.p_yetkili,telefon:g.p_telefon,eposta:g.p_eposta,notu:g.p_notu};return bos()}
     if(name==='sohbet_kisi')return r.fulfill({json:[...yonetim.sohbetler].sort((a,b)=>b.son.localeCompare(a.son))});
     if(name==='sohbet_mesaj'){const zid=new URL(r.request().url()).searchParams.get('zid').replace('eq.','');return r.fulfill({json:yonetim.mesajlar.filter(m=>m.zid===zid)})}
     const kisi=yonetim.sohbetler.find(k=>k.zid===g.p_zid);
     if(name==='platform_sohbet_yanit'){yonetim.mesajlar.push({id:yonetim.mesajlar.length+1,zid:g.p_zid,kim:'y',metin:g.p_metin,t:new Date().toISOString()});Object.assign(kisi,{okunmamis:0,asistan:false,son_kim:'y',son_metin:g.p_metin});return r.fulfill({json:yonetim.mesajlar.length})}
     if(name==='platform_sohbet_guncelle'){if(g.p_asistan!=null)kisi.asistan=g.p_asistan;if(g.p_arsiv!=null)kisi.arsiv=g.p_arsiv;if(g.p_notu!=null)kisi.notu=g.p_notu;if(g.p_okundu)kisi.okunmamis=0;return bos()}
     if(name==='platform_sohbet_sil'){yonetim.sohbetler=yonetim.sohbetler.filter(k=>k.zid!==g.p_zid);return bos()}
     if(name==='asistan_ayar')return r.fulfill({json:yonetim.ayar});
     if(name==='platform_asistan_ayar_yaz'){yonetim.ayar={acik:g.p_acik,ek_bilgi:g.p_ek_bilgi,karsilama:''};return bos()}
   }
   if(name==='uyeler'&&eposta===SAHIP)return r.fulfill({json:Object.entries(hesaplar).filter(([,x])=>x).map(([e,x])=>({kullanici_id:e,firma_id:'f-'+x.firma,etkin:x.etkin!==false,kullanici_adi:x.uye.kullanici_adi,ad_soyad:x.uye.ad_soyad,rol:x.uye.rol}))});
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
     if(g.p_durum)f.durum=g.p_durum;if(g.p_deneme_bitis)f.deneme_bitis=g.p_deneme_bitis;if(g.p_paket)f.paket=g.p_paket;if(g.p_arac_siniri)f.arac_siniri=g.p_arac_siniri;if(g.p_ad)f.ad=g.p_ad;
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
 // ── program sahibi paneli ──
 const T=p.locator('main#team'),sekme=ad=>T.locator('.sekme button',{hasText:ad}).click(),durumBekle=bas=>p.waitForFunction(b=>document.querySelector('main#team output[role=status]')?.textContent.startsWith(b),bas);
 // veritabanı adımı kurulmadan: bölümler "bekleniyor" der, firma işlemleri çalışır
 yonetim=yeniYonetim();
 const batumOnce={...firmalar.batum};
 for(const ad of ['MESAJLAR','ÖDEMELER','ASİSTAN']){await sekme(ad);await T.locator('.kutu.bekliyor').first().waitFor();assert.match(await T.locator('.kutu.bekliyor').first().innerText(),/KURULUM ADIMI BEKLENİYOR/)}
 await sekme('FİRMALAR');await T.locator('article.firma').first().waitFor();
 assert.equal(await T.locator('article.firma small.kullanim').count(),0);
 // arama ve süzgeç
 await T.locator('.arac input').fill('batum');
 assert.deepEqual(await T.locator('article.firma').evaluateAll(a=>a.map(x=>x.dataset.kod)),['batum']);
 await T.locator('.arac input').fill('');
 await T.locator('[data-suzgec=acik]').click();
 assert.equal(await T.locator('article.firma').count(),firmaSayisi+1,'bütün firmalar açık');
 await T.locator('[data-suzgec=bitiyor]').click();
 assert.equal(await T.locator('article.firma').count(),0,'süresi uzatılan batum artık bitenler arasında değil');
 await T.locator('[data-suzgec=kapali]').click();
 assert.match(await T.locator('[data-liste]').innerText(),/BU SÜZGEÇTE FİRMA YOK/);
 await T.locator('[data-suzgec=hepsi]').click();
 // firma detayı: ayarlar, kullanıcılar; kurulmamış bölümler bekliyor
 await T.locator('article[data-kod=batum] [data-detay]').click();
 const ayar=T.locator('form[data-ayar]');await ayar.waitFor();
 assert.equal(await T.locator('h1').innerText(),'BATUM LOJİSTİK');
 assert.match(await T.innerText(),/BARAN BATUM[\s\S]*YÖNETİCİ · GİRİŞ: BATUM \/ BARAN/);
 assert.doesNotMatch(await T.innerText(),/AYŞE ARAS/,'başka firmanın kullanıcısı görünmez');
 assert.equal(await T.locator('.kutu.bekliyor').count(),2);
 await ayar.locator('[name=ad]').fill(' ');await p.evaluate(()=>document.querySelector('form[data-ayar]').noValidate=true);await ayar.locator('[type=submit]').click();
 assert.match(await ayar.locator('output').innerText(),/FİRMA ADINI YAZIN/);
 await ayar.locator('[name=ad]').fill('Batum Lojistik A.Ş.');await ayar.locator('[name=paket]').selectOption('kurumsal');await ayar.locator('[name=arac_siniri]').fill('200');
 await ayar.locator('[name=deneme_bitis]').fill('2027-06-30');await ayar.locator('[type=submit]').click();
 await durumBekle('AYARLAR KAYDEDİLDİ');
 assert.deepEqual({ad:firmalar.batum.ad,paket:firmalar.batum.paket,arac:firmalar.batum.arac_siniri,bitis:firmalar.batum.deneme_bitis,durum:firmalar.batum.durum},{ad:'Batum Lojistik A.Ş.',paket:'kurumsal',arac:200,bitis:'2027-06-30',durum:'deneme'});
 // veritabanı adımı kurulduktan sonra
 yonetim.kurulu=true;
 await T.locator('header button').click();await T.locator('article.firma').first().waitFor();
 assert.match(await T.locator('.sayilar').innerText(),/1\s*OKUNMAMIŞ MESAJ/);
 assert.match(await T.locator('article[data-kod=batum] small.kullanim').innerText(),/1 KULLANICI · \d+ KAYIT · SON HAREKET: 29\.12\.2026/);
 assert.match(await T.locator('.sekme').innerText(),/MESAJLAR\s*1/);
 await p.screenshot({path:`${out}/panel-firmalar-${width}.png`,fullPage:true});
 // ödeme: firma detayından eklenir, süre uzar
 await T.locator('article[data-kod=batum] [data-detay]').click();
 const of=T.locator('form[data-odeme]');await of.waitFor();
 await of.locator('[name=sure]').selectOption('6ay');
 assert.equal(await of.locator('[name=tutar]').inputValue(),'250','süre seçilince liste fiyatı gelir');
 await of.locator('[name=tutar]').fill('abc');await of.locator('[type=submit]').click();
 assert.match(await of.locator('output').innerText(),/TUTARI SAYI OLARAK/);
 await of.locator('[name=tutar]').fill('250');await of.locator('[name=notu]').fill('havale');await of.locator('[type=submit]').click();
 await durumBekle('ÖDEME KAYDEDİLDİ');
 assert.deepEqual(yonetim.odemeler.map(o=>[o.firma_id,o.tutar,o.para,o.sure,o.notu]),[['f-batum',250,'EUR','6ay','havale']]);
 assert.equal(firmalar.batum.deneme_bitis,'2027-12-29','6 aylık ödeme bitişin üstüne 182 gün ekler');
 assert.match(await T.locator('[data-odemeler]').innerText(),/250 €[\s\S]*6 AYLIK · HAVALE/);
 // yetkili ve not
 const nf=T.locator('form[data-not]');
 await nf.locator('[name=yetkili]').fill('Baran Batum');await nf.locator('[name=telefon]').fill('0500 000 00 01');await nf.locator('[name=notu]').fill('Yılbaşında aranacak');await nf.locator('[type=submit]').click();
 await durumBekle('NOT KAYDEDİLDİ');
 assert.equal(yonetim.notlar['f-batum'].notu,'Yılbaşında aranacak');
 assert.equal(await T.locator('form[data-not] [name=yetkili]').inputValue(),'Baran Batum');
 await p.screenshot({path:`${out}/panel-firma-${width}.png`,fullPage:true});
 // sınırsız kullanım ödemesi firmayı süresiz açar
 await T.locator('form[data-odeme] [name=sure]').selectOption('sinirsiz');
 assert.equal(await T.locator('form[data-odeme] [name=tutar]').inputValue(),'3000');
 await T.locator('form[data-odeme] [type=submit]').click();await durumBekle('ÖDEME KAYDEDİLDİ');
 assert.equal(firmalar.batum.durum,'etkin');
 assert.match(await T.locator('.sayilar').innerText(),/SÜRESİZ AÇIK/);
 await T.locator('header button').click();await T.locator('article.firma').first().waitFor();
 // ödemeler bölümü: toplamlar, ekleme, silme
 await sekme('ÖDEMELER');await T.locator('form[data-odeme]').waitFor();
 assert.match(await T.locator('.sayilar').innerText(),/3\.250 €\s*TOPLAM[\s\S]*2\s*ÖDEME KAYDI/);
 await T.locator('form[data-odeme] [type=submit]').click();
 assert.match(await T.locator('form[data-odeme] output').innerText(),/FİRMAYI SEÇİN/);
 await T.locator('form[data-odeme] [name=firma]').selectOption('f-aras');await T.locator('form[data-odeme] [name=uzat]').uncheck();
 await T.locator('form[data-odeme] [name=para]').selectOption('TRY');await T.locator('form[data-odeme] [name=tutar]').fill('1500,50');
 await T.locator('form[data-odeme] [type=submit]').click();await durumBekle('ÖDEME KAYDEDİLDİ');
 assert.equal(yonetim.odemeler.at(-1).tutar,1500.5);
 assert.equal(firmalar.aras.durum,'etkin','süre uzatma işareti kapalıyken firma değişmez');
 assert.match(await T.locator('.sayilar').innerText(),/3\.250 € \+ 1\.500,50 ₺\s*TOPLAM/);
 await p.screenshot({path:`${out}/panel-odemeler-${width}.png`,fullPage:true});
 p.once('dialog',d=>d.accept());
 await T.locator('[data-odemeler] .satir',{hasText:'ARAS'}).locator('button').click();await durumBekle('ÖDEME SİLİNDİ');
 assert.equal(yonetim.odemeler.length,2);
 // mesajlar: liste, sohbet, yanıt, asistan, arşiv, silme
 await sekme('MESAJLAR');await T.locator('.sohbet').first().waitFor();
 assert.equal(await T.locator('.sohbet').count(),2);
 assert.match(await T.locator('.sohbet.yeni').innerText(),/DENİZ ÖRNEK · ÖRNEK LOJİSTİK[\s\S]*2 YENİ[\s\S]*0500 000 00 00/);
 await p.screenshot({path:`${out}/panel-mesajlar-${width}.png`,fullPage:true});
 await T.locator('.sohbet.yeni').click();await T.locator('.akis p').nth(2).waitFor();
 assert.equal(await T.locator('.akis b').count(),0,'ziyaretçi metni HTML olarak yorumlanmaz');
 assert.equal(await T.locator('a[href="tel:05000000000"]').count(),1);
 await T.locator('.yanit textarea').fill('Merhaba, sizi arıyorum.');await T.locator('.yanit button').click();
 await durumBekle('YANIT GÖNDERİLDİ');
 assert.match(await T.locator('.akis p.y').innerText(),/SİZ[\s\S]*MERHABA, SİZİ ARIYORUM\./i);
 assert.deepEqual({asistan:yonetim.sohbetler[0].asistan,okunmamis:yonetim.sohbetler[0].okunmamis},{asistan:false,okunmamis:0});
 await p.screenshot({path:`${out}/panel-sohbet-${width}.png`,fullPage:true});
 await T.locator('[data-asistan]').click();await durumBekle('ASİSTAN YENİDEN AÇILDI');
 assert.equal(yonetim.sohbetler[0].asistan,true);
 await T.locator('[data-snot] textarea').fill('Sıcak müşteri');await T.locator('[data-snot] button').click();await durumBekle('NOT KAYDEDİLDİ');
 assert.equal(yonetim.sohbetler[0].notu,'Sıcak müşteri');
 await T.locator('[data-arsivle]').click();await durumBekle('ARŞİVLENDİ');
 assert.equal(await T.locator('.sohbet').count(),1);
 await T.locator('[data-arsiv="1"]').click();await T.locator('.sohbet').first().waitFor();
 assert.match(await T.locator('.sohbet').innerText(),/DENİZ ÖRNEK/);
 await T.locator('.sohbet').click();await T.locator('[data-sil]').waitFor();
 p.once('dialog',d=>d.accept());await T.locator('[data-sil]').click();await durumBekle('SOHBET SİLİNDİ');
 assert.equal(yonetim.sohbetler.length,1);
 // hareketler: kurulmadan bekliyor, kurulunca kullanıcılar, son işlemler, özet
 await sekme('HAREKETLER');await T.locator('.kutu.bekliyor').waitFor();
 assert.match(await T.locator('.kutu.bekliyor').innerText(),/0009/);
 yonetim.hareketKurulu=true;
 await sekme('FİRMALAR');await T.locator('article.firma').first().waitFor();
 await sekme('HAREKETLER');await T.locator('[data-kullanici]').first().waitFor();
 assert.match(await T.locator('.sayilar').innerText(),/1\s*ŞU AN ÇALIŞAN[\s\S]*4\s*BUGÜNKÜ İŞLEM[\s\S]*9\s*SON 7 GÜN İŞLEM/);
 assert.match(await T.locator('[data-kullanici]').first().innerText(),/AYŞE ARAS · ARAS NAKLİYAT[\s\S]*ŞU AN ÇALIŞIYOR[\s\S]*BUGÜN 4 · 7 GÜNDE 9 İŞLEM/);
 assert.match(await T.locator('[data-kullanici=baran]').innerText(),/3 GÜN ÖNCE[\s\S]*SON İŞLEM: YOK/);
 assert.match(await T.locator('[data-kullanici=ali]').innerText(),/HİÇ GİRMEDİ/);
 await p.screenshot({path:`${out}/panel-hareket-kullanici-${width}.png`,fullPage:true});
 await T.locator('[data-gorunum=akis]').click();
 assert.match(await T.locator('[data-hareket] .satir').first().innerText(),/AYŞE ARAS · SİPARİŞLER · 2 KAYIT EKLEDİ[\s\S]*ARAS NAKLİYAT/);
 assert.match(await T.locator('[data-hareket]').innerText(),/FİLO · DEĞİŞTİRDİ[\s\S]*T1 \/ T2 TAKİBİ · SİLDİ[\s\S]*SİSTEM · ŞUBELER · EKLEDİ/);
 await p.screenshot({path:`${out}/panel-hareket-akis-${width}.png`,fullPage:true});
 await T.locator('[data-hfirma]').selectOption('f-batum');
 assert.equal(await T.locator('[data-hareket] .satir').count(),1,'firma seçilince yalnızca o firmanın işlemleri');
 await T.locator('[data-hfirma]').selectOption('');
 await T.locator('[data-gorunum=ozet]').click();
 assert.match(await T.locator('[data-hareket]').innerText(),/SİPARİŞLER\s*6[\s\S]*FİLO\s*2/);
 assert.match(await T.locator('[data-hareket]').innerText(),/7 GÜNDÜR İŞLEM YAPMAYAN AÇIK FİRMALAR[\s\S]*BATUM/i);
 await p.screenshot({path:`${out}/panel-hareket-ozet-${width}.png`,fullPage:true});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#team').scrollWidth<=innerWidth),'hareket ekranı taşıyor');
 // asistan ayarı
 await sekme('ASİSTAN');const af=T.locator('form[data-asistan-ayar]');await af.waitFor();
 await af.locator('[name=acik]').uncheck();await af.locator('[name=ek_bilgi]').fill('Ocakta ilk ay ücretsiz.');await af.locator('[type=submit]').click();
 await durumBekle('ASİSTAN AYARI KAYDEDİLDİ');
 assert.deepEqual(yonetim.ayar,{acik:false,ek_bilgi:'Ocakta ilk ay ücretsiz.',karsilama:''});
 assert.match(await T.locator('.sayilar').innerText(),/KAPALI/);
 await p.screenshot({path:`${out}/panel-asistan-${width}.png`,fullPage:true});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#team').scrollWidth<=innerWidth),'panel taşıyor');
 // panel denemesinin değiştirdiği örnek firma eski haline döner; sonraki adımlar aynı başlangıçla sürer
 Object.assign(firmalar.batum,batumOnce);
 await sekme('FİRMALAR');await T.locator('article.firma').first().waitFor();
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
