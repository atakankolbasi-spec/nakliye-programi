// Tek ekrandan sefer açma denemesi. Kullanım: PORT=4188 node scripts/serve.mjs  →  node scripts/hizli-dogrula.mjs http://127.0.0.1:4188 <çıktı klasörü>
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright');
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({viewport: {width, height}});
  const page = await ctx.newPage();
  const hatalar = []; page.on('pageerror', e => hatalar.push(e.message));
  await page.goto(base + '/index.html#trips');
  const once = await page.locator('main tbody tr, main .record-card').count();
  await page.getByRole('button', {name: 'YENİ SEFER', exact: true}).click();
  const f = page.locator('#quick-form');
  await assert.doesNotReject(f.waitFor());
  assert.equal(await f.locator('input:visible,select:visible').count(), 12, 'görünen alan sayısı');

  // Müşteri seçince son işi hazır gelir
  await f.getByLabel('MÜŞTERİ', {exact: true}).selectOption({label: 'KUZEY DIŞ TİCARET'});
  assert.notEqual(await f.getByLabel('NEREDEN').inputValue(), '');
  await f.getByLabel('NEREDEN').fill('istanbul'); await f.getByLabel('NEREYE').fill('berlin');
  await f.getByLabel('AĞIRLIK / TON').fill('18'); await f.getByLabel('MÜŞTERİ ÜCRETİ').fill('28000');
  await f.getByLabel('PARA BİRİMİ', {exact: true}).selectOption('EUR');

  // Eksik araçla kayıt olmaz
  await f.getByRole('button', {name: 'SEFERİ AÇ'}).click();
  assert(await f.isVisible(), 'araç seçilmeden kapanmamalı');

  // Plaka seçince sürücü kendiliğinden gelir
  await f.getByLabel('PLAKA').selectOption({label: '34 NKS 360 · ÖZMAL'});
  await f.getByLabel('SÜRÜCÜ', {exact: true}).selectOption({index: 1});
  await f.getByLabel('SEFER GİDERİ / TAŞIYICI BEDELİ').fill('22000');
  await f.getByLabel('GİDER PARA BİRİMİ').selectOption('EUR');
  assert.match(await f.locator('#qs-profit').textContent(), /KÂR.*6\.000/);
  assert.equal(await f.locator('#qs-route').textContent(), 'İSTANBUL → BERLİN');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'yana taşma yok');
  await page.screenshot({path: `${out}/hizli-form-${width}.png`});
  await f.evaluate(el => el.closest('dialog').scrollTo(0, 0)); await page.screenshot({path: `${out}/hizli-ust-${width}.png`});

  // İkinci yük eklenip çıkarılabilir
  await f.getByRole('button', {name: /BAŞKA YÜK EKLE/}).click();
  assert.equal(await f.locator('.qs-load').count(), 2);
  assert.equal(await f.locator('.qs-type:visible').count(), 0, 'çok yükte tür sorulmaz');
  await f.getByRole('button', {name: 'BU YÜKÜ ÇIKAR'}).click();
  assert.equal(await f.locator('.qs-load').count(), 1);

  await f.getByRole('button', {name: 'SEFERİ AÇ'}).click();
  const d = page.getByRole('dialog');
  await d.getByText('AÇILDI', {exact: false}).first().waitFor();
  assert.match(await d.locator('#dialog-title').textContent(), /^SF-\d+ AÇILDI$/);
  assert.match(await d.locator('.qs-steps').textContent(), /SP-\d+ OLUŞTU/);
  for (const ad of ['YÜKLEME PLANI', 'EVRAKLAR', 'T1 / T2 TAKİBİ']) assert(await d.locator('.qs-steps a', {hasText: ad}).getAttribute('href'), ad);
  await page.waitForTimeout(500); await page.screenshot({path: `${out}/hizli-sonra-${width}.png`});
  await d.getByRole('button', {name: 'SEFER DETAYI'}).click();
  assert.match(await d.locator('#dialog-title').textContent(), /^SF-\d+$/);
  await d.getByRole('button', {name: 'KAPAT'}).last().click();
  assert.equal(await page.locator('main tbody tr, main .record-card').count(), once + 1, 'yeni sefer listede');

  // Yenileyince kayıt duruyor; sipariş ekranında eski yol da duruyor
  await page.reload();
  assert.equal(await page.locator('main tbody tr, main .record-card').count(), once + 1);
  await page.goto(base + '/index.html#orders'); await page.reload();
  await page.getByRole('button', {name: 'YENİ SİPARİŞ', exact: true}).click();
  await page.locator('#order-form').waitFor();
  assert.deepEqual(hatalar, []);
  await ctx.close();
}
await browser.close();
console.log('TEK EKRANDA SEFER DENEMESİ GEÇTİ');
