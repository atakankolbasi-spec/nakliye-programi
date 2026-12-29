import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? 'test-results/readability');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  // Fresh test context: no user browser profile or real records are accessed.
  const page = await browser.newPage({ viewport: { width: 1600, height: 1060 }, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:4173/#drivers');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(dir, 'MASAUSTU-SURUCULER-v2.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(dir, 'MOBIL-390-SURUCULER-v2.png'), fullPage: true });
  await page.locator('tbody tr').first().screenshot({ path: resolve(dir, 'MOBIL-390-SURUCU-KARTI-v2.png') });
  const edit = page.locator('[data-edit-card="d5"]');
  await edit.focus(); await page.keyboard.press('Enter');
  await page.screenshot({ path: resolve(dir, 'MOBIL-390-SURUCU-FORMU-v2.png') });
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
  await page.screenshot({ path: resolve(dir, 'MOBIL-390-KLAVYE-ODAGI-v2.png') });
  await page.keyboard.press('Escape');
  await page.goto('http://127.0.0.1:4173/#overview');
  await page.screenshot({ path: resolve(dir, 'MOBIL-390-ANA-EKRAN-v2.png'), fullPage: true });
  await page.setViewportSize({ width: 1600, height: 1060 });
  await page.screenshot({ path: resolve(dir, 'MASAUSTU-ANA-EKRAN-v2.png'), fullPage: true });
  console.log('READABILITY SCREENSHOTS SAVED');
} finally {
  await browser.close();
}
