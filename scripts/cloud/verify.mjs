import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import assert from 'node:assert/strict';
const folder=resolve('site');
await mkdir('test-results',{recursive:true});
const server=createServer(async(req,res)=>{
 try{
   const path=new URL(req.url,'http://localhost').pathname;
   const file=resolve(folder,'.'+(path==='/'?'/index.html':path));
   if(!file.startsWith(folder))throw Error();
   const content=await readFile(file);
   res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'})[extname(file)]||'application/octet-stream'});
   res.end(content);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch();
try{
for(const width of [390,1600]){
 const p=await b.newPage({viewport:{width,height:980}});
 // Açılış animasyonu acilis-dogrula.mjs içinde ayrıca denenir; burada görülmüş sayılır.
 await p.addInitScript(()=>sessionStorage.setItem('truck-v8-seen','1'));
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(7500);
 let space={data:{},rev:0,read_to:0,company:'a',branch:'b',last_success:new Date().toISOString()};
 let watches=[];
 let staff=[],asStaff=false;
 await p.route('**/*',async r=>{
   if(r.request().url().startsWith(base))return r.continue();
   const url=new URL(r.request().url()),name=url.pathname.split('/').at(-1);
   if(!url.hostname.endsWith('.supabase.co'))return r.abort();
   if(name==='token'){
     const login=r.request().postDataJSON();
     asStaff=login.email==='nt.staff.demo@example.com'&&login.password==='DEMO-STAFF-123';
     if(!asStaff&&(login.password!=='EXAMPLE'||!login.email?.endsWith('@example.com')||login.email.startsWith('nt.staff.')))return r.fulfill({status:400,json:{}});
     return r.fulfill({json:{access_token:'EXAMPLE',expires_in:3600}});
   }
   if(name==='nt-staff'){
     const {action,username,enabled,screens,page}=r.request().postDataJSON();
     if(action==='list'&&!asStaff)return r.fulfill({json:staff});
     if(['create','edit'].includes(action)&&!asStaff){staff=[{username,enabled,screens}];return r.fulfill({json:{ok:true}})}
     if(action==='read'&&staff[0].enabled&&(!page||staff[0].screens.includes(page)))return r.fulfill({json:{...staff[0],rows:[{code:'DEMO123'}]}});
     return r.fulfill({status:403,json:{}});
   }
   if(name==='kur')return r.fulfill({json:{tarih:'2026-12-29',kurlar:{TRY:1,EUR:60.1234,USD:51.6761},kaynak:'TCMB DÖVİZ SATIŞ'}});
   if(name==='yakit')return r.fulfill({json:{tarih:{il:'2026-12-24',kapi:'2026-12-29',ulke:'2026-12-21'},iller:{'EDİRNE':{fiyat:90.4,ilceler:{}}},kapilar:{'KAPIKULE':51.26},ulkeler:{BG:{ad:'BULGARİSTAN',fiyat:1.668,tarih:'2026-12-21'}},eksik:[]}});
   if(asStaff)return r.fulfill({json:[]});
   if(name==='nt_store'){
     const d=r.request().postDataJSON();
     assert.equal(d.expected,space.rev);
     space.data=d.payload;
     for(const item of d.watch_list)watches=[{kind:item.kind,mrn:item.number,active:item.open,company:'a',branch:'b',events:[],id:'w'}];
     return r.fulfill({json:++space.rev});
   }
   return r.fulfill({json:name==='nt_space'?[space]:name==='nt_watch'?watches:[]});
 });
 try{
   await p.goto(base,{waitUntil:'commit'});
   await p.waitForSelector('#ntPassword');
   await p.evaluate(()=>document.fonts.ready);
   await p.screenshot({path:'test-results/nt-login-'+width+'.png'});
   assert.ok(await p.evaluate(()=>document.querySelector('#ntLogin').scrollWidth<=innerWidth));
   await p.fill('#ntUser','unknown');
   await p.fill('#ntPassword','EXAMPLE');
   await p.press('#ntPassword','Enter');
   await p.waitForSelector('#ntLogin output:not(:empty)');
   assert.equal(await p.locator('#ntBar').count(),0);
   await p.fill('#ntUser',width===390?'ADMİN':'admin');
   await p.keyboard.press('Tab');
   await p.waitForFunction(()=>document.activeElement.id==='ntPassword');
   await p.fill('#ntPassword','BAD');
   await p.press('#ntPassword','Enter');
   await p.waitForFunction(()=>document.querySelector('#ntPassword')?.value==='' && !document.querySelector('#ntLogin button').disabled);
   assert.equal(await p.locator('#ntBar').count(),0);
   await p.fill('#ntPassword','EXAMPLE');
   await p.click('#ntLogin button');
   await p.waitForSelector('#ntBar');
   await p.waitForSelector('.workspace');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await p.screenshot({path:'test-results/nt-home-'+width+'.png'});
   // günün kuru üst çubukta; tek ekrandan sefer açılır; yakıt gideri kapı fiyatıyla hesaplanır
   await p.waitForFunction(()=>document.querySelector('#ntBar [data-kur]').textContent.startsWith('€ 60,1234'));
   const kaydetti=()=>p.waitForFunction(()=>document.querySelector('#ntBar span').textContent.includes('KAYDEDİLDİ'));
   await p.evaluate(async w=>{
     const {storage}=await import('./src/bridge.js'),k='nakliye.preview.v1',d=JSON.parse(storage.getItem(k))||(await import('./src/data.js')).seed();
     d.customers.push({id:'c-'+w,name:'ACME '+w,city:'İZMİR',kind:'MÜŞTERİ',archived:false});
     d.vehicles.push({id:'v-'+w,plate:'34 TST '+w,trailer:'34 TST 1',branch:'MERKEZ',carrierId:null,capacity:24,inspection:'2027-12-01',insurance:'2027-12-01',driverId:'d-'+w});
     d.drivers.push({id:'d-'+w,name:'ÖRNEK SÜRÜCÜ '+w,branch:'MERKEZ',carrierId:null,licence:'CE',expiry:'2027-12-01',healthExpiry:'2027-12-01'});
     storage.setItem(k,JSON.stringify(d));
   },width);
   await kaydetti();
   await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
   const seferOnce=await p.evaluate(async()=>JSON.parse((await import('./src/bridge.js')).storage.getItem('nakliye.preview.v1')||'{"trips":[]}').trips.length);
   await p.getByRole('button',{name:'YENİ SEFER',exact:true}).click();
   const qs=p.locator('#quick-form');
   await qs.getByLabel('MÜŞTERİ',{exact:true}).selectOption('c-'+width);
   await qs.getByLabel('NEREDEN').fill('istanbul');await qs.getByLabel('NEREYE').fill('sofya');
   await qs.getByLabel('AĞIRLIK / TON').fill('10');await qs.getByLabel('MÜŞTERİ ÜCRETİ').fill('3000');
   await qs.getByLabel('PLAKA').selectOption('v-'+width);
   assert.notEqual(await qs.getByLabel('SÜRÜCÜ',{exact:true}).inputValue(),'','plakanın sürücüsü kendiliğinden gelmeli');
   await qs.getByRole('button',{name:'SEFERİ AÇ'}).click();
   await p.getByRole('dialog').getByText('SIRADAKİ ADIMLAR').waitFor();
   await kaydetti();
   assert.equal(space.data['nakliye.preview.v1']?JSON.parse(space.data['nakliye.preview.v1']).trips.length:-1,seferOnce+1,'sefer buluta yazılmalı');
   await p.getByRole('dialog').getByRole('button',{name:'KAPAT'}).last().click();
   await p.goto(base+'/#finance');await p.waitForSelector('.workspace');
   await p.getByRole('button',{name:'GİDER EKLE'}).click();
   const gf=p.locator('#expense-form');
   await gf.getByLabel('YAKIT ALINAN YER').selectOption('kapi:KAPIKULE');
   await gf.getByLabel('LİTRE',{exact:true}).fill('400');
   assert.equal(await gf.getByLabel('TUTAR').inputValue(),'20504');
   await gf.getByLabel('YAKIT ALINAN YER').selectOption('kapi:HABUR');
   await gf.getByLabel('LİTRE FİYATI').fill('47.5');
   assert.equal(await gf.getByLabel('TUTAR').inputValue(),'19000');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.screenshot({path:'test-results/nt-yakit-'+width+'.png'});
   await gf.getByRole('button',{name:'GİDERİ KAYDET'}).click();
   await kaydetti();
   await p.reload({waitUntil:'commit'});await p.waitForSelector('.workspace');
   assert.match(await p.locator('main').textContent(),/YAKIT · HABUR SINIR KAPISI · 400 LT × 47,5 TL/);
   await p.getByRole('button',{name:'YAKIT FİYATLARI'}).click();
   assert.equal(await p.locator('#fuel-form').getByLabel('HABUR LİTRE FİYATI').inputValue(),'47.5','elle fiyat kayıttan geri gelmeli');
   await p.getByRole('dialog').getByRole('button',{name:'VAZGEÇ'}).click();
   await p.goto(base,{waitUntil:'commit'});await p.waitForSelector('.workspace');
   await p.getByText('KULLANICILAR',{exact:true}).click();
   await p.click('#team .selected');
   await p.fill('#team [name=username]','demo');
   await p.fill('#team [name=password]','DEMO-STAFF-123');
   await p.check('#team [value=orders]');
   await p.check('#team [value=finance]');
   await p.screenshot({path:'test-results/nt-team-'+width+'.png'});
   assert.equal(await p.evaluate(()=>document.querySelector('#team').scrollWidth<=innerWidth),true);
   await p.click('#team [type=submit]');
   await p.click('#team article button');
   await p.uncheck('#team [value=finance]');
   await p.click('#team [type=submit]');
   await p.waitForSelector('#team article button');
   assert.deepEqual(staff[0].screens,['orders']);
   await p.click('#team header button');
   await p.click('#ntBar a[href="./mrn.html"]');
   await p.click('#new');
   await p.fill('[name=number]','26TRDEMO0000000077');
   await p.click('#form button.gold');
   await p.waitForFunction(()=>document.querySelector('#ntBar span').textContent.includes('KAYDEDİLDİ'));
   assert.equal(watches[0].active,true);
   await p.reload();
   await p.waitForSelector('article[data-test],#list article');
   await p.click('#ntBar a[href="./telefon.html"]');
   await p.waitForSelector('#docs article');
   await p.evaluate(()=>document.fonts.ready);
   await p.screenshot({path:'test-results/nt-phone-'+width+'.png',fullPage:true});
   await p.goto(base+'/mrn.html');
   await p.click('[data-toggle]');
   await p.waitForFunction(()=>document.querySelector('#ntBar span').textContent.includes('KAYDEDİLDİ'));
   assert.equal(watches[0].active,false);
   await p.click('#ntBar button:first-of-type');
   await p.fill('#ntUser','demo');
   await p.fill('#ntPassword','DEMO-STAFF-123');
   await p.click('#ntLogin button');
   await p.waitForSelector('#team .card');
   await p.goto(base+'/dorse.html#finance',{waitUntil:'commit'});
   await p.waitForSelector('#team .card');
   assert.equal(await p.locator('#team nav button').allTextContents().then(x=>x.join()),'SİPARİŞLER');
   assert.equal(await p.locator('#ntBar').count(),0);
   staff[0].enabled=false;
   await p.reload({waitUntil:'commit'});
   await p.waitForSelector('#ntPassword');
   assert.deepEqual(errors,[]);
   console.log(width,'OK');
 }catch(e){console.log(errors.slice(0,3), (await p.locator('body').innerText()).slice(0,200));throw e}
 await p.close();
}
}finally{await b.close();server.close()}

