import { test, expect } from '@playwright/test';

for (const width of [390,1600]) {
  test(width+'px: route motion, filters, modal and menu transitions', async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto('/');
    const light=page.locator('.chosen .beam');
    const dash=()=>light.evaluate(el=>getComputedStyle(el).strokeDashoffset);
    const first=await dash();
    await expect.poll(dash).not.toBe(first);
    await page.locator('[data-select-trip="t3"]').click();
    await expect(page.locator('.map-callout')).toContainText('SF-1050');
    await page.locator('.map-callout').click();
    await expect(page.getByRole('dialog')).toContainText('SF-1050');
    await page.keyboard.press('Escape');
    await page.locator('[data-action="new-order"]').hover();
    await expect(page.locator('[data-action="new-order"]')).toHaveCSS('animation-name','sweep');
    if(width===390) await page.locator('[data-action="navigation"]').click();
    await page.getByRole('navigation',{name:'ANA BÖLÜMLER'}).getByRole('link',{name:'SÜRÜCÜLER'}).click();
    await expect(page.locator('main')).toHaveCSS('animation-name','arrive');
    await expect(page.locator('h1')).toHaveText('SÜRÜCÜLER');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/#overview');
    await expect(light).toHaveCSS('animation-name','none');
    await expect(page.locator('main')).toHaveCSS('animation-name','none');
  });
}
