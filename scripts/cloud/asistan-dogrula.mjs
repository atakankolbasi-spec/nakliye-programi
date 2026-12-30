// Site asistanını gerçek tarayıcıda, taklit yapay zekâ ve taklit veritabanıyla dener. Gerçek servise bağlanmaz.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {handle,sinirci} from '../../worker/asistan-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const folder=resolve('site'),out=process.argv[2]||'test-results';
await mkdir(out,{recursive:true});
const tur={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
let yz='acik',ayar={acik:true,ek_bilgi:''};
const izin=sinirci();
const server=createServer(async(req,res)=>{
 try{
   const u=new URL(req.url,'http://'+req.headers.host);
   if(u.pathname==='/api/asistan'){
     const govde=await new Promise(r=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>r(b))});
     const y=await handle(new Request(u,{method:req.method,headers:req.headers,body:req.method==='POST'?govde:undefined}),{izin,ayar:async()=>ayar,
       ai:async m=>{if(yz==='bozuk')throw Error();const s=m.at(-1).content.toLocaleLowerCase('tr');return /fiyat/i.test(s)?'PAKETLERİMİZ AŞAĞIDA. [FIYAT]':/denemek/i.test(s)?'BİLGİLERİNİZİ BIRAKIN, SİZİ ARAYALIM. [INSAN]':'TRUCK OPERATION NAKLİYE PROGRAMIDIR.'}});
     res.writeHead(y.status,Object.fromEntries(y.headers));return res.end(await y.text());
   }
   const file=resolve(folder,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(folder))throw Error();
   res.writeHead(200,{'Content-Type':tur[extname(file)]||'application/octet-stream'});
   res.end(await readFile(file));
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch();
for(const [w,h,ad,kurulu] of [[1440,900,'bilgisayar',true],[390,844,'telefon',true],[1440,900,'kurulumsuz',false]]){
 // Taklit veritabanı: sohbet işlevleri. kurulu=false → veritabanı adımı henüz uygulanmamış (404).
 const db={mesajlar:[],kisi:null,asistan:true,id:0,sinir:false};
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:ad==='kurulumsuz'?1:2,locale:'tr-TR'}),p=await c.newPage(),hata=[];
 p.on('pageerror',e=>hata.push(e.message));
 await p.route('https://example.supabase.co/**',async r=>{
   const ad2=new URL(r.request().url()).pathname.split('/').pop(),g=r.request().postDataJSON();
   assert.equal(r.request().headers().apikey,'sb_publishable_EXAMPLE');
   if(!kurulu)return r.fulfill({status:404,json:{code:'PGRST202'}});
   if(ad2==='sohbet_yaz'){
     if(db.sinir)return r.fulfill({status:400,json:{message:'cok_fazla'}});
     assert.match(g.p_zid,/^[0-9a-f-]{36}$/);assert.ok(['m','a'].includes(g.p_kim));
     db.mesajlar.push({id:++db.id,kim:g.p_kim,metin:g.p_metin,zid:g.p_zid});return r.fulfill({json:{id:db.id,asistan:db.asistan}});
   }
   if(ad2==='sohbet_oku')return r.fulfill({json:{asistan:db.asistan,mesajlar:db.mesajlar.filter(m=>m.id>g.p_sonra)}});
   if(ad2==='sohbet_iletisim'){db.kisi=g;return r.fulfill({status:204,body:''})}
   return r.fulfill({status:404,json:{}});
 });
 yz='acik';ayar={acik:true,ek_bilgi:''};
 await p.goto(base+'/tanitim.html');
 const kok=p.locator('#toAsistan');
 await kok.locator('.ac').waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'yana taşma');
 await p.screenshot({path:`${out}/asistan-${ad}-kapali.png`});
 await kok.locator('.ac').click();
 await kok.locator('.pencere').waitFor();
 assert.match(await kok.locator('.akis').innerText(),/MERHABA/);
 assert.equal(await kok.locator('.hizli button').count(),4);
 assert.equal(await p.evaluate(()=>document.activeElement?.name),'metin','açılınca yazma alanı odakta');
 // hızlı soru: fiyat kartı
 await kok.locator('.hizli button').first().click();
 await kok.locator('.kart').waitFor();
 assert.match(await kok.locator('.kart').innerText(),/1 AYLIK\s*50 €[\s\S]*SINIRSIZ KULLANIM\s*3\.000 €/);
 assert.doesNotMatch(await kok.locator('.akis').innerText(),/\[FIYAT\]/);
 assert.doesNotMatch(await kok.locator('.akis .m.a_').last().innerText(),/50 €|PAKETLERİMİZ/,'fiyat yazıyla değil yalnızca kartla gelir');
 // yazarak soru
 await kok.locator('.yaz input').fill('Program ne işe yarar?');await kok.locator('.yaz input').press('Enter');
 await kok.locator('.m.a_',{hasText:'NAKLİYE PROGRAMIDIR'}).waitFor();
 // HTML olarak yorumlanmaz
 await kok.locator('.yaz input').fill('<img src=x onerror=window.kirildi=1>');await kok.locator('.yaz button').click();
 await kok.locator('.m.a_').nth(2).waitFor();
 assert.equal(await p.evaluate(()=>window.kirildi),undefined);assert.equal(await kok.locator('.akis img').count(),0);
 // deneme isteği: iletişim formu
 await kok.locator('.yaz input').fill('Denemek istiyorum');await kok.locator('.yaz button').click();
 const form=kok.locator('form.iletisim');await form.waitFor();
 await form.locator('button').click();
 assert.match(await form.locator('output').innerText(),/ADINIZI VE GEÇERLİ/);
 await form.locator('[name=ad]').fill('Deniz Örnek');await form.locator('[name=telefon]').fill('abc');await form.locator('button').click();
 assert.match(await form.locator('output').innerText(),/ADINIZI VE GEÇERLİ/);
 await form.locator('[name=telefon]').fill('0500 000 00 00');await form.locator('[name=firma]').fill('Örnek Lojistik');
 await p.screenshot({path:`${out}/asistan-${ad}-acik.png`});
 await form.locator('button').click();
 if(kurulu){
   await kok.locator('.m.s_',{hasText:'TEŞEKKÜRLER'}).waitFor();
   assert.deepEqual({ad:db.kisi.p_ad,tel:db.kisi.p_telefon,firma:db.kisi.p_firma},{ad:'Deniz Örnek',tel:'0500 000 00 00',firma:'Örnek Lojistik'});
   assert.deepEqual(db.mesajlar.map(m=>m.kim).join(''),'mamamama','ziyaretçi ve asistan mesajları sırayla kaydedilir');
   assert.equal(new Set(db.mesajlar.map(m=>m.zid)).size,1);
   // program sahibi yanıt yazar: ziyaretçi görür, asistan susar
   db.asistan=false;db.mesajlar.push({id:++db.id,kim:'y',metin:'MERHABA, BEN YETKİLİ. SİZİ ARIYORUM.'});
   await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   await kok.locator('.m.y_',{hasText:'BEN YETKİLİ'}).waitFor({timeout:15000});
   const once=await kok.locator('.m.a_').count();
   await kok.locator('.yaz input').fill('Tamam bekliyorum');await kok.locator('.yaz button').click();
   await kok.locator('.m.s_',{hasText:'YETKİLİMİZE İLETİLDİ'}).waitFor();
   assert.equal(await kok.locator('.m.a_').count(),once,'yetkili girince asistan cevap yazmaz');
   // günlük sınır
   db.sinir=true;
   await kok.locator('.yaz input').fill('bir daha');await kok.locator('.yaz button').click();
   await kok.locator('.m.s_',{hasText:'ÇOK FAZLA MESAJ'}).waitFor();
   db.sinir=false;db.asistan=true;
 }else{
   // veritabanı adımı yokken: asistan cevap verir, iletişim kaydı açıkça başarısız der
   await form.locator('output',{hasText:'KAYDEDİLEMEDİ'}).waitFor();
 }
 // kapat / aç: geçmiş durur, sayfa yenilenince de durur
 await p.keyboard.press('Escape');
 assert.equal(await kok.locator('.pencere').isVisible(),false);
 await p.reload();await kok.locator('.ac').click();
 await kok.locator('.m.m_',{hasText:'Program ne işe yarar?'}).waitFor();
 assert.equal(await kok.locator('.hizli').isVisible(),false);
 // yapay zekâ çalışmazsa hazır cevap
 yz='bozuk';
 const kartOnce=await kok.locator('.kart').count();
 await kok.locator('.yaz input').fill('fiyat nedir');await kok.locator('.yaz button').click();
 await p.waitForFunction(n=>document.querySelectorAll('#toAsistan .kart').length===n+1,kartOnce);
 await kok.locator('.yaz input').fill('sürücü ekranı var mı');await kok.locator('.yaz button').click();
 await kok.locator('.m.a_',{hasText:'PROGRAM TELEFONDA DA ÇALIŞIR'}).waitFor();
 // asistan kapalıysa form çıkar
 ayar={acik:false};
 await p.evaluate(()=>{localStorage.clear()});await p.reload();await kok.locator('.ac').click();
 await kok.locator('.yaz input').fill('merhaba');await kok.locator('.yaz button').click();
 await kok.locator('.m.s_',{hasText:'ASİSTAN ŞU AN KAPALI'}).waitFor();await kok.locator('form.iletisim').waitFor();
 // sayfanın geri kalanı çalışıyor
 await p.keyboard.press('Escape');
 await p.locator('header .login').click();await p.waitForSelector('#ntPassword');
 assert.equal(await p.locator('#toAsistan').count(),0,'asistan yalnızca tanıtım sayfasında');
 assert.deepEqual(hata,[]);
 await c.close();
}
// başka siteden gelen istek reddedilir
assert.equal((await fetch(base+'/api/asistan',{method:'POST',headers:{origin:'https://baska.test','content-type':'application/json'},body:'{"mesajlar":[{"kim":"m","metin":"x"}]}'})).status,403);
await b.close();server.close();
console.log('ASİSTAN DOĞRULAMASI GEÇTİ');
