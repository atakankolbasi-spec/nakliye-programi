import { test, expect } from '@playwright/test';

test('published demo limitations remain visible on desktop and phone screens', async ({ page }) => {
  for (const width of [1600, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const section of ['overview', 'orders', 'drivers', 'finance', 'settings']) {
      await page.goto('/#' + section);
      const notice = page.getByRole('region', { name: 'DENEME SÜRÜMÜ', exact: true });
      await expect(notice).toBeVisible();
      await expect(notice).toContainText('YALNIZCA ÖRNEK VERİ KULLANIN');
      await expect(notice).toContainText('GERÇEK FİRMA GİRİŞİ, E-FATURA VE CANLI GPS YOKTUR');
      expect(await notice.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
