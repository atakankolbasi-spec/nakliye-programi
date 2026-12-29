import {chromium} from 'playwright';
const browser=await chromium.launch();
const page=await browser.newPage({locale:'tr-TR',viewport:{width:1440,height:1020}});
page.on('pageerror',console.error);
await page.goto('http://127.0.0.1:4173/evrak.html?firma=demo-a&sefer=t3');
await page.locator('#edit').click({timeout:4000});
const tripDate=await page.locator('.bar span').first().evaluate(el=>el.textContent.slice(-10).split('.').reverse().join('-'));const fields={address:'ÖRNEK CAD. 3 • ANKARA / TR'};
for(const i of [0,1]){
 for(const [k,v] of Object.entries({issue:'ANKARA',issueDate:tripDate,pickup:tripDate}))fields[i+'-'+k]=v;
}
for(const [k,v] of Object.entries(fields))await page.locator('[name="'+k+'"]').fill(v);
await page.locator('#save').click();
for(const name of ['LADELIST','CMR']){
 if(name==='CMR')await page.locator('#cmr').click();
 const path='../../outputs/'+name+'-SF1050';
 await page.pdf({path:path+'.pdf',preferCSSPageSize:true,printBackground:true});
 await page.screenshot({path:path+'-EKRAN.png'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.documentElement.scrollWidth===390);
 console.log(name,await page.evaluate(()=>[document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('article')).map(a=>a.getBoundingClientRect().width)]));
 await page.screenshot({path:path+'-TELEFON.png'});
 await page.setViewportSize({width:1440,height:1020});
}
await browser.close();
