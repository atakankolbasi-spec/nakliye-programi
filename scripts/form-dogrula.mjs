// Yeni ekleme pencerelerini örnek veriyle dener. Önce: PORT=4188 node scripts/serve.mjs ; sonra: node scripts/form-dogrula.mjs http://127.0.0.1:4188 <klasör>
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [base,out]=process.argv.slice(2);
const b=await chromium.launch();
for(const [w,h] of [[390,844],[1440,900]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(8000);
 const tasma=async ad=>assert.ok(await p.evaluate(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1}),ad+': pencere yana taşmamalı');
 // ARAÇ: plaka önizlemesi, düğmeyle seçim, tarih kısayolu, kaydet ve yeni ekle
 await p.goto(base+'/index.html#fleet');await p.reload();
 await p.locator('[data-new-card="vehicles"]').first().click();await p.waitForSelector('#card-form');
 await p.fill('#card-form [name=plate]','34 form 01');await p.fill('#card-form [name=trailer]','34 drs 01');
 assert.equal(await p.locator('.ka-plaka span').first().textContent(),'34 FORM 01','plaka büyük harfle önizlenmeli');
 assert.equal(await p.locator('.ka-plaka').count(),2,'dorse plakası da görünmeli');
 const sube=p.locator('#card-form [name=branch]');const ikinci=await sube.locator('option').nth(1).getAttribute('value');
 await p.locator('#card-form label:has([name=branch]) .ka-cip').nth(1).click();
 assert.equal(await sube.inputValue(),ikinci,'düğme şubeyi seçmeli');
 assert.ok((await p.locator('.ka-ozet').textContent()).includes(ikinci.toLocaleUpperCase('tr-TR')),'önizleme şubeyi göstermeli');
 await p.locator('#card-form label:has([name=capacity]) .ka-cip',{hasText:'26 TON'}).click();
 assert.equal(await p.inputValue('#card-form [name=capacity]'),'26');
 await p.locator('#card-form label:has([name=inspection]) .ka-cip',{hasText:'+1 YIL'}).click();
 const muayene=await p.inputValue('#card-form [name=inspection]');
 assert.ok(/^\d{4}-\d\d-\d\d$/.test(muayene)&&Date.parse(muayene)-Date.now()>300*864e5,'muayene bir yıl ileri alınmalı');
 assert.match(await p.locator('.ka-ozet').textContent(),/36[4-6] GÜN/);
 await tasma('araç');await p.waitForTimeout(700);await p.screenshot({path:`${out}/form-arac-${w}.png`});
 await p.click('#card-form .ka-tekrar');
 await p.waitForFunction(()=>document.querySelector('dialog[open] #card-form [name=plate]')?.value==='');
 assert.ok(await p.locator('tbody',{hasText:'34 FORM 01'}).count()>0,'araç listeye eklenmeli');
 await p.fill('#card-form [name=plate]','34 form 02');await p.click('#card-form .dialog-footer .primary');
 await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
 assert.ok(await p.locator('tbody',{hasText:'34 FORM 02'}).count()>0,'ikinci araç da eklenmeli');
 // DÜZENLEMEDE "YENİ EKLE" DÜĞMESİ OLMAZ
 await p.locator('[data-card-type="vehicles"][data-edit-card]').first().click();await p.waitForSelector('#card-form');
 assert.equal(await p.locator('.ka-tekrar').count(),0);await p.keyboard.press('Escape');
 // SÜRÜCÜ
 await p.goto(base+'/index.html#drivers');await p.reload();
 await p.locator('[data-new-card="drivers"]').first().click();await p.waitForSelector('#card-form');
 await p.fill('#card-form [name=name]','örnek form sürücü');
 assert.equal(await p.locator('.ka-ad').textContent(),'ÖRNEK FORM SÜRÜCÜ');assert.equal(await p.locator('.ka-harf').textContent(),'ÖF');
 await p.locator('#card-form label:has([name=licence]) .ka-cip',{hasText:/^C$/}).click();
 assert.equal(await p.inputValue('#card-form [name=licence]'),'C');
 await tasma('sürücü');await p.waitForTimeout(700);await p.screenshot({path:`${out}/form-surucu-${w}.png`});
 await p.click('#card-form .dialog-footer .primary');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
 assert.ok(await p.locator('tbody',{hasText:'ÖRNEK FORM SÜRÜCÜ'}).count()>0,'sürücü listeye eklenmeli');
 // MÜŞTERİ
 await p.goto(base+'/index.html#customers');await p.reload();
 await p.locator('[data-new-card="customers"]').first().click();await p.waitForSelector('#card-form');
 await p.fill('#card-form [name=name]','örnek form müşteri');await p.fill('#card-form [name=city]','bursa');
 await p.fill('#card-form [name=addresses]','örnek depo 1\nörnek depo 2');
 assert.match(await p.locator('.ka-ozet').textContent(),/2 ADRES/);
 await tasma('müşteri');await p.waitForTimeout(700);await p.screenshot({path:`${out}/form-musteri-${w}.png`});
 await p.click('#card-form .dialog-footer .primary');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
 assert.ok(await p.locator('tbody',{hasText:'ÖRNEK FORM MÜŞTERİ'}).count()>0,'müşteri listeye eklenmeli');
 // SEFER: özet, seçilen plakayı gösterir
 await p.goto(base+'/index.html#trips');await p.reload();await p.click('[data-action="new-trip"]');await p.waitForSelector('#quick-form');
 const arac=p.locator('#quick-form [name=vehicleId]');const ilk=await arac.locator('option').nth(1);
 await arac.selectOption(await ilk.getAttribute('value'));
 const plaka=(await ilk.textContent()).split(' · ')[0];
 await p.waitForFunction(x=>document.querySelector('.ka-plaka span')?.textContent===x,plaka);
 await p.locator('#quick-form label:has([name=date]) .ka-cip',{hasText:'YARIN'}).click();
 assert.ok(Date.parse(await p.inputValue('#quick-form [name=date]'))>Date.now(),'çıkış yarına alınmalı');
 await tasma('sefer');await p.waitForTimeout(700);await p.screenshot({path:`${out}/form-sefer-${w}.png`});
 assert.deepEqual(errs,[]);await c.close();
}
console.log('EKLEME PENCERELERİ DENEMESİ GEÇTİ');await b.close();
