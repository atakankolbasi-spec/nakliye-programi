// V8 açılışını gerçek tarayıcıda, taklit sunucuyla dener: sesli, sessiz, atla, giriş, yenileme, hata.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,rename} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const folder=resolve('site'),out=process.argv[2]||'test-results';
await mkdir(out,{recursive:true});
const tur={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.wav':'audio/wav'};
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
const b=await chromium.launch();
let tamam=true;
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
async function sayfa(width,height,{video=false,azHareket=false,bozuk=null}={}){
 const c=await b.newContext({viewport:{width,height},deviceScaleFactor:video?1:2,reducedMotion:azHareket?'reduce':'no-preference',...(video?{recordVideo:{dir:out,size:{width,height}}}:{})});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(9000);
 let space={data:{},rev:0,read_to:0,company:'a',branch:'b',last_success:new Date().toISOString()};
 await p.route('**/*',async r=>{
   const u=r.request().url();
   if(u.startsWith(base)){if(bozuk&&u.endsWith(bozuk))return r.abort();return r.continue()}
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
 await p.goto(base,{waitUntil:'commit'});
 await p.waitForSelector('#ntPassword',{state:'attached'});
 return {c,p,errors};
}
const kare=p=>p.frameLocator('iframe[title="TRUCK OPERATION • AÇILIŞ"]');
const acilisVar=p=>p.locator('iframe[title="TRUCK OPERATION • AÇILIŞ"]').count();
const formKilitli=p=>p.evaluate(()=>document.querySelector('#ntLogin').inert);
try{
for(const [width,height] of [[390,844],[1440,900]]){
 const ad=width===390?'telefon':'masaustu';
 // 1. sesli başlat: baştan sona oynar, biter, gerçek form açılır
 {const {c,p,errors}=await sayfa(width,height,{video:true});
  assert.equal(await acilisVar(p),1,'açılış görünmedi');
  assert.equal(await formKilitli(p),true,'açılış sırasında form kilitli olmalı');
  await kare(p).locator('#go').waitFor();
  await p.waitForTimeout(700);
  await p.screenshot({path:`${out}/${ad}-1-bekliyor.png`});
  await kare(p).locator('#go').click();
  await p.waitForTimeout(1300);await p.screenshot({path:`${out}/${ad}-2-farlar.png`});
  await p.waitForTimeout(1500);await p.screenshot({path:`${out}/${ad}-3-parlama.png`});
  await p.waitForFunction(()=>!document.querySelector('iframe'),null,{timeout:9000});
  assert.equal(await formKilitli(p),false,'bitince form açılmalı');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'ntFirm','bitince ilk alan seçili olmalı');
  await p.waitForTimeout(400);
  await p.screenshot({path:`${out}/${ad}-4-giris.png`});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#ntLogin').scrollWidth<=innerWidth),'giriş ekranı taşıyor');
  assert.ok(await p.evaluate(()=>{const i=document.querySelector('#ntLogin img');return i.complete&&i.naturalWidth===1254}),'logo yüklenmedi');
  // yenileme: aynı oturumda tekrar gösterilmez
  await p.reload({waitUntil:'commit'});await p.waitForSelector('#ntPassword');
  assert.equal(await acilisVar(p),0,'yenilemede tekrar gösterildi');
  // yanlış ve doğru giriş: mevcut giriş değişmedi
  await p.fill('#ntFirm','aras');await p.fill('#ntUser','ayse');await p.fill('#ntPassword','YANLIS');await p.press('#ntPassword','Enter');
  await p.waitForSelector('#ntLogin output:not(:empty)');
  await p.waitForFunction(()=>document.querySelector('#ntPassword')?.value===''&&!document.querySelector('#ntLogin button').disabled);
  assert.equal(await acilisVar(p),0);
  await p.fill('#ntPassword','ORNEK-SIFRE-123');await p.press('#ntPassword','Enter');
  await p.waitForSelector('#ntBar');await p.waitForSelector('.workspace');
  assert.equal(await acilisVar(p),0,'giriş yapmış kullanıcıya gösterildi');
  await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
  assert.equal(await acilisVar(p),0,'giriş yapmış kullanıcıya yenilemede gösterildi');
  assert.deepEqual(errors,[]);
  const v=p.video();await c.close();await rename(await v.path(),`${out}/${ad}-acilis.webm`);}
 // 2. atla: hemen kapanır, ses hiç başlamaz
 {const {c,p,errors}=await sayfa(width,height);
  await kare(p).locator('button').first().click();
  await p.waitForFunction(()=>!document.querySelector('iframe'));
  assert.equal(await formKilitli(p),false);
  await p.fill('#ntFirm','aras');await p.fill('#ntUser','ayse');await p.fill('#ntPassword','ORNEK-SIFRE-123');await p.press('#ntPassword','Enter');
  await p.waitForSelector('.workspace');
  assert.deepEqual(errors,[]);await c.close();}
 // 3. sessiz: sesi kapatıp başlat; yine oynar ve biter
 {const {c,p,errors}=await sayfa(width,height);
  await kare(p).locator('#mute').click();
  assert.equal(await kare(p).locator('#mute').textContent(),'SESİ AÇ');
  await kare(p).locator('#go').click();
  await p.waitForFunction(()=>!document.querySelector('iframe'),null,{timeout:9000});
  assert.equal(await formKilitli(p),false);
  assert.deepEqual(errors,[]);await c.close();}
 // 4. hata: logo ya da ses yüklenemezse açılış kapanır, giriş kullanılır
 for(const bozuk of ['/acilis/logo.png','/acilis/motor.wav','/acilis/intro.html']){
  const {c,p}=await sayfa(width,height,{bozuk});
  if(bozuk.endsWith('.wav'))await kare(p).locator('#go').click().catch(()=>{});
  if(bozuk.endsWith('intro.html'))await p.evaluate(()=>document.querySelector('iframe')?.dispatchEvent(new Event('error')));
  await p.waitForFunction(()=>!document.querySelector('iframe'),null,{timeout:9000});
  assert.equal(await formKilitli(p),false,bozuk+' hatasında form açılmalı');
  await p.fill('#ntFirm','aras');await p.fill('#ntUser','ayse');await p.fill('#ntPassword','ORNEK-SIFRE-123');await p.press('#ntPassword','Enter');
  await p.waitForSelector('.workspace');
  await c.close();}
 // 5. hareketi azalt ayarı: açılış hiç gösterilmez
 {const {c,p}=await sayfa(width,height,{azHareket:true});
  assert.equal(await acilisVar(p),0);assert.equal(await formKilitli(p),false);await c.close();}
}
console.log('AÇILIŞ DOĞRULAMASI GEÇTİ');
}catch(e){tamam=false;console.error('BAŞARISIZ:',e.message.slice(0,500))}
finally{await b.close();server.close()}
process.exit(tamam?0:1);
