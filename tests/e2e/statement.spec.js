import {test,expect} from '@playwright/test';
for(const width of [390,1600])test('CARİ EKSTRE · '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto('/#finance');
 await page.click('[data-ac-open=ledger]');
 await expect(page.locator('.ac-rows')).toContainText('SP-2001');
 await page.selectOption('#branch','İSTANBUL');
 await expect(page.locator('.ac-rows')).not.toContainText('SP-2004');
 await expect(page.locator('.ac-rows')).toContainText('18.000,00');
 await page.selectOption('[name=side]','carrier');
 await page.selectOption('#branch','ALL');
 await page.selectOption('[name=account]','k1');
 await expect(page.locator('.ac-rows')).toContainText('SF-1049');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 const download=page.waitForEvent('download');
 await page.click('#ac-csv');
 expect((await download).suggestedFilename()).toContain('EKSTRE');
});