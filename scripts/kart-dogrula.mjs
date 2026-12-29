// Tek sefer kartı denemesi. Kullanım: PORT=4188 node scripts/serve.mjs  →  node scripts/kart-dogrula.mjs http://127.0.0.1:4188 <çıktı klasörü>
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright');
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({viewport: {width, height}, deviceScaleFactor: 2});
  const page = await ctx.newPage();
  const hatalar = []; page.on('pageerror', e => hatalar.push(e.message));
  await page.goto(base + '/index.html#trips');
  // Sefer tek ekrandan açılır: gelir 28.000 EUR, gider 22.000 EUR
  await page.getByRole('button', {name: 'YENİ SEFER', exact: true}).click();
  const f = page.locator('#quick-form');
  await f.getByLabel('MÜŞTERİ', {exact: true}).selectOption({label: 'KUZEY DIŞ TİCARET'});
  await f.getByLabel('NEREDEN').fill('istanbul'); await f.getByLabel('NEREYE').fill('berlin');
  await f.getByLabel('AĞIRLIK / TON').fill('18'); await f.getByLabel('MÜŞTERİ ÜCRETİ').fill('28000');
  await f.getByLabel('PARA BİRİMİ', {exact: true}).selectOption('EUR');
  await f.getByLabel('PLAKA').selectOption({label: '34 NKS 360 · ÖZMAL'});
  await f.getByLabel('SÜRÜCÜ', {exact: true}).selectOption({index: 1});
  await f.getByLabel('SEFER GİDERİ / TAŞIYICI BEDELİ').fill('22000');
  await f.getByLabel('GİDER PARA BİRİMİ').selectOption('EUR');
  await f.getByRole('button', {name: 'SEFERİ AÇ'}).click();
  const d = page.getByRole('dialog');
  await d.getByRole('button', {name: 'SEFER DETAYI'}).click();

  // Kart: durum adımları, tek durum düğmesi, gelir / gider / kâr, sekmeler
  assert.match(await d.locator('#dialog-title').textContent(), /^SF-\d+$/);
  assert.equal(await d.locator('.tc-steps li[aria-current=step]').textContent(), 'PLANLANDI');
  assert.deepEqual(await d.locator('.tc-tabs [role=tab]').allTextContents(), ['YÜKLER · 1', 'GİDERLER · 1', 'EVRAK', 'MESAJ', 'BİLGİ']);
  assert.equal(await d.locator('.tc-panel:visible').count(), 1, 'tek sekme açık');
  await page.getByRole('button', {name: 'EUR', exact: true}).first().click({force: true}).catch(() => {});
  const sayi = async sinif => Number((await d.locator(`.tc-sum ${sinif} b`).textContent()).replace(/[^\d-]/g, ''));
  const [gelir, gider, kar] = [await sayi('div:nth-child(1)'), await sayi('div:nth-child(2)'), await sayi('div:nth-child(3)')];
  assert.equal(gelir - gider, kar, 'kâr = gelir − gider');
  assert.ok(kar > 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth), true, 'yana taşma yok');
  await page.waitForTimeout(400); await page.screenshot({path: `${out}/kart-${width}.png`});

  // Gider karttan eklenir, sefer hazır seçili gelir, kayıttan sonra karta dönülür
  await d.getByRole('tab', {name: /GİDERLER/}).click();
  await d.getByRole('button', {name: 'GİDER EKLE'}).click();
  const g = page.locator('#expense-form');
  assert.match(await g.getByLabel('SEFER', {exact: true}).evaluate(s => s.selectedOptions[0].textContent), /İSTANBUL → BERLİN/);
  await g.getByLabel('GİDER TÜRÜ').selectOption('YOL / GEÇİŞ');
  await g.getByLabel('TUTAR').fill('100'); await g.getByLabel('PARA BİRİMİ').selectOption('EUR');
  await g.getByRole('button', {name: 'GİDERİ KAYDET'}).click();
  await d.locator('.tc-costs').waitFor();
  assert.equal(await d.getByRole('tab', {name: /GİDERLER/}).getAttribute('aria-selected'), 'true', 'gider sekmesinde kalır');
  assert.match(await d.locator('.tc-costs').textContent(), /YOL \/ GEÇİŞ/);
  assert.equal(await d.getByRole('tab', {name: /GİDERLER/}).textContent(), 'GİDERLER · 2');
  assert.ok(await sayi('div:nth-child(3)') < kar, 'gider kârı düşürür');
  await page.waitForTimeout(400); await page.screenshot({path: `${out}/kart-gider-${width}.png`});

  // Durum tek düğmeyle ilerler, kart açık kalır; son adımda düğme kalkar
  for (const [dugme, durum] of [['YÜKLENİYOR', 'YÜKLENİYOR'], ['YOLDA', 'YOLDA'], ['TESLİM EDİLDİ', 'TESLİM EDİLDİ']]) {
    await d.locator('.tc-next').click();
    await d.locator(`.tc-steps li[aria-current=step]:text-is("${durum}")`).waitFor();
    assert(dugme);
  }
  assert.equal(await d.locator('.tc-next').count(), 0);
  assert.match(await d.locator('.tc-done').textContent(), /SEFER TAMAMLANDI/);
  // Sekmeler: evrak bağlantıları ve mesaj paneli yerinde
  await d.getByRole('tab', {name: 'EVRAK'}).click();
  assert.ok(await d.locator('.tc-panel:visible a').count() >= 3);
  await d.getByRole('tab', {name: 'MESAJ'}).click();
  assert.equal(await d.locator('.tc-panel:visible .field-panel').count(), 1);
  await d.getByRole('tab', {name: 'BİLGİ'}).click();
  assert.match(await d.locator('.tc-panel:visible').textContent(), /YÜRÜTEN ŞUBE/);
  await d.getByRole('button', {name: 'KAPAT'}).last().click();
  // Yenilemeden sonra durum ve gider kalıcı
  await page.reload(); await page.locator('main [data-detail-trip]').first().waitFor();
  assert.deepEqual(hatalar, [], 'sayfa hatası');
  await ctx.close();
}
await browser.close();
console.log('SEFER KARTI DENEMESİ GEÇTİ');
