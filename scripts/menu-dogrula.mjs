// Menü denemesi: beş başlık, yetkisiz ekranların gizlenmesi, adresle açılamaması. Örnek veriyle çalışır.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright');
const [base,out]=process.argv.slice(2);await mkdir(out,{recursive:true});
const b=await chromium.launch();
try{
 for(const [width,height] of [[390,844],[1440,900],[1280,720]]){
   for(const yetki of [null,{rol:'personel',ekranlar:['siparisler','musteriler']}]){
     const p=await (await b.newContext({viewport:{width,height},deviceScaleFactor:2})).newPage();
     const hata=[];p.on('pageerror',e=>hata.push(e.message));
     await p.addInitScript(y=>{if(y)globalThis.ntYetki=y},yetki);
     await p.goto(base+'/index.html#finance');await p.waitForSelector('.workspace');
     const ad=`${width}-${yetki?'personel':'tam'}`;
     if(yetki)assert.equal(await p.locator('main h1').first().innerText(),'OPERASYON MERKEZİ','yetkisiz ekran adresle açılmamalı');
     else assert.match(await p.locator('main h1').first().innerText(),/FİNANS/);
     let basliklar,ogeler;
     if(width<700){
       await p.getByRole('button',{name:'ANA MENÜYÜ AÇ'}).click();
       const d=p.getByRole('dialog');
       basliklar=await d.locator('.mobile-navigation h3').allInnerTexts();
       ogeler=(await d.locator('.mobile-navigation a').allInnerTexts()).map(x=>x.trim());
       assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth),'menü taşıyor');
       await p.waitForTimeout(300);await p.screenshot({path:`${out}/menu-${ad}.png`});
     }else{
       basliklar=await p.locator('.rail-group').evaluateAll(x=>x.map(g=>g.getAttribute('aria-label')));
       ogeler=await p.locator('.rail nav .rail-item').evaluateAll(x=>x.map(a=>a.getAttribute('aria-label')));
       if(await p.locator('.rail-bottom .rail-item').count())ogeler.push('AYARLAR');
       assert.ok(await p.evaluate(()=>{const r=document.querySelector('.rail'),son=[...r.querySelectorAll('.rail-item')].at(-1).getBoundingClientRect();return son.bottom<=innerHeight||r.scrollHeight>r.clientHeight&&getComputedStyle(r).overflowY!=='visible'}),'yan menü ekrana sığmıyor ve kaydırılamıyor');
       await p.waitForTimeout(300);await p.screenshot({path:`${out}/menu-${ad}.png`});
     }
     if(yetki){
       assert.deepEqual(basliklar,['OPERASYON','TAKİP','MÜŞTERİ VE PARA']);
       assert.deepEqual(ogeler,['GENEL BAKIŞ','SİPARİŞLER','İŞ TAKİBİ','MÜŞTERİLER']);
     }else{
       assert.deepEqual(basliklar,['OPERASYON','TAKİP','FİLO','MÜŞTERİ VE PARA','YÖNETİM']);
       assert.deepEqual(ogeler,['GENEL BAKIŞ','SEFERLER','SİPARİŞLER','3B YÜKLEME','İŞ TAKİBİ','FİLO','SÜRÜCÜLER','TAŞIYICILAR','MÜŞTERİLER','FİNANS VE FATURALAR','ŞUBELER','RAPORLAR','AYARLAR']);
     }
     assert.deepEqual(hata,[]);await p.context().close();
   }
 }
 console.log('MENÜ DENEMESİ GEÇTİ');
}finally{await b.close()}
