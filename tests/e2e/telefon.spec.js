import {test,expect} from '@playwright/test';
for(const width of [390,1600])test('TELEFON KURULUMU · '+width,async({page})=>{
 const external=[];
 await page.setViewportSize({width,height:920});
 page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4174/'))external.push(r.url())});
 await page.goto('/mrn.html');
 await page.getByRole('link',{name:'TELEFON BİLDİRİMLERİ'}).click();
 await expect(page.locator('#info')).toContainText('KURULUM BEKLİYOR');
 await expect(page.locator('#enable')).toBeDisabled();
 await expect(page.locator('#remote')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(await page.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
 expect(external).toEqual([]);
 if(process.env.PHONE_PREVIEW)await page.screenshot({path:process.env.PHONE_PREVIEW+'/telefon-'+width+'.png',fullPage:true});
 await page.getByRole('link',{name:/MRN TAKİBİ/}).click();
 await expect(page.locator('#watchButton')).toBeVisible();
});