import {test,expect,chromium} from '@playwright/test';
import {createWatch} from '../../scripts/mrn-watch.mjs';
test('TARAYICI KAPALIYKEN İKİ BELGE · YENİDEN BAŞLATMA VE OKUNDU',async({},info)=>{
 const sent=[];
 let time=Date.now(),scope;
 const options={file:info.outputPath('watch.json'),now:()=>time,
   query:async()=>({status:'ok',rows:'Transit Romania 09/05/2026 - 10:00 Arrived at Destination'}),
   notify:async(...args)=>{sent.push(args);return true}};
 let watch=createWatch(options);
 const key='nakliye.preview.v1.mrn';
 const rows=['T1','T2'].map((kind,index)=>({
   trip:'t3',number:'26TRDEMO000000007'+index,kind,auto:true,status:'ok',checked:new Date(time).toISOString(),
   events:[{country:'BULGARİSTAN',code:'BG',utc:'2026-05-07T01:00Z',raw:'Notification of Crossing Frontiers',state:'SINIR GEÇİŞİ BİLDİRİLDİ',ab:true}]
 }));
 let browser;
 async function start(storageState){
   browser=await chromium.launch();
   const page=await browser.newPage({baseURL:info.project.use.baseURL,storageState});
   await page.route('**/api/mrn/watch',route=>{
     const payload=route.request().postDataJSON();
     scope=payload.scope;
     return route.fulfill({json:watch.sync(payload)});
   });
   await page.route('**/api/mrn',route=>route.abort());
   return page;
 }
 try{
   let p=await start();
   await p.goto('/mrn.html');
   await p.evaluate(([key,rows])=>localStorage.setItem(key,JSON.stringify(rows)),[key,rows]);
   await p.reload();
   await expect(p.locator('#watchState')).toContainText('2 BELGE');
   const state=await p.context().storageState();
   await browser.close();
   watch=createWatch(options);
   time+=1900000;
   await watch.step();await watch.step();
   expect(sent).toEqual([['T1','0070'],['T2','0071']]);
   expect(watch.sync({scope}).notes).toHaveLength(2);
   watch=createWatch(options);
   p=await start(state);
   await p.goto('/mrn.html');
   await expect(p.locator('#bell')).toContainText('2');
   await expect(p.locator('.hero')).toContainText('VARIŞ BİLDİRİLDİ');
   await p.locator('#bell').click();
   await expect(p.locator('#changes article')).toHaveCount(2);
   for(const width of [1600,390]){
     await p.setViewportSize({width,height:980});
     expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
     if(process.env.MRN_SCREENSHOTS)await p.screenshot({path:process.env.MRN_SCREENSHOTS+'/mrn-watch-'+width+'.png',fullPage:true});
   }
   await p.locator('#read').click();
   await expect(p.locator('#bell')).toContainText('0');
   await p.reload();
   await expect(p.locator('#changes article')).toHaveCount(0);
 }finally{await browser?.close()}
});