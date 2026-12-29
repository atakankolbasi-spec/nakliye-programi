// Plaka seçince sürücünün gelmesini örnek veriyle dener. Önce: PORT=4188 node scripts/serve.mjs ; sonra: node scripts/plaka-dogrula.mjs http://127.0.0.1:4188 <klasör>
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [base,out]=process.argv.slice(2);
const b=await chromium.launch();
for(const [w,h] of [[390,844],[1440,900]]){
 const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(8000);
 await p.goto(base+'/index.html#trips');await p.click('[data-action="plan-trip"]');
 await p.waitForSelector('#trip-form [name=vehicleId]');
 const id=(await p.$$eval('#trip-form [name=vehicleId] option',o=>o.map(x=>x.value).filter(Boolean)))[0];
 await p.goto(base+'/index.html#fleet');await p.reload();
 await p.locator(`[data-edit-card="${id}"][data-card-type="vehicles"]`).click();
 await p.waitForSelector('#card-form [name=driverId]');
 const opts=await p.$$eval('#card-form [name=driverId] option',o=>o.map(x=>[x.value,x.textContent]));
 // aracın kaynağına uyan ilk sürücü
 let chosen=null;
 for(const [v] of opts.slice(1)){await p.selectOption('#card-form [name=driverId]',v);await p.click('#card-form [type=submit]');
   if(await p.locator('#card-form').count()===0||!(await p.locator('dialog[open] #card-form').count())){chosen=v;break}}
 assert.ok(chosen,'uygun sürücü kaydedilemedi');
 await p.waitForTimeout(300);
 await p.screenshot({path:`${out}/filo-${w}.png`});
 assert.ok(await p.locator('text=/SÜRÜCÜ · /').count()>0,'araç listesinde sürücü görünmeli');
 await p.goto(base+'/index.html#trips');await p.reload();await p.click('[data-action="plan-trip"]');
 await p.waitForSelector('#trip-form [name=vehicleId]');
 const has=await p.$$eval('#trip-form [name=vehicleId] option',(o,id)=>o.some(x=>x.value===id),id);
 assert.ok(has,'araç müsait listede değil');
 await p.selectOption('#trip-form [name=vehicleId]',id);
 assert.equal(await p.$eval('#trip-form [name=driverId]',s=>s.value),chosen,'sürücü kendiliğinden gelmedi');
 await p.locator('#trip-form [name=driverId]').scrollIntoViewIfNeeded();
 await p.screenshot({path:`${out}/sefer-${w}.png`});
 assert.deepEqual(errs,[]);await c.close();
}
console.log('PLAKA–SÜRÜCÜ DENEMESİ GEÇTİ');await b.close();
