import { chromium } from 'playwright';
const browser=await chromium.launch();
for(const width of [1600,390]){
 const p=await browser.newPage({locale:'tr-TR',viewport:{width,height:width===390?844:1000},deviceScaleFactor:process.env.SMALL?0.64:1});
 p.on('pageerror',err=>console.error(err));
 for(const page of process.argv.slice(2)){
 await p.goto('http://127.0.0.1:4173/#'+page);
 await p.waitForSelector('h1');await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished)));
 const path=(process.env.SMALL?'../':'../../outputs/')+'V4-'+width+'-'+page+'.png';
 console.log(width,page,await p.evaluate(()=>[document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('td,button,th,.table-wrap,.metric,.map-stats')).filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.tagName)]));
 await p.screenshot({path,fullPage:true,animations:'disabled'});
 if(page==='orders'){await p.locator('[data-action="new-order"]').click();await p.screenshot({path:path.replace('orders','form'),animations:'disabled'});await p.keyboard.press('Escape')}
 }
 await p.close()
}
await browser.close();
