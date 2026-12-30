// Sürücü gideri ve merkez onayı denemesi. Kullanım: PORT=4188 node scripts/serve.mjs  →  node scripts/onay-dogrula.mjs http://127.0.0.1:4188 <çıktı klasörü>
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright');
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({viewport: {width, height}, deviceScaleFactor: 2});
  const page = await ctx.newPage();
  const hatalar = []; page.on('pageerror', e => hatalar.push(e.message));
  // Büyük bir fiş fotoğrafı tarayıcıda üretilir (telefon kamerası yerine)
  await page.goto(base + '/surucu.html?firma=demo-a&surucu=d1');
  const fis = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 3000, 2000); g.fillStyle = '#000'; g.font = '200px sans-serif'; g.fillText('ÖRNEK FİŞ 50 EUR', 300, 1000);
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  let sira = 0;
  const masraf = async (tutar, fisli) => {
    await page.getByRole('button', {name: /MASRAFLAR/}).click();
    await page.getByLabel('MASRAF TÜRÜ').selectOption('YAKIT');
    await page.getByLabel('TUTAR').fill(String(tutar));
    await page.getByLabel('PARA BİRİMİ').selectOption('EUR');
    if (fisli) await page.getByLabel(/FİŞ FOTOĞRAFI/).setInputFiles({name: 'fis.png', mimeType: 'image/png', buffer: fis});
    await page.getByRole('button', {name: 'MASRAFI KAYDET'}).click();
    sira++;
    await page.waitForFunction(n => (JSON.parse(localStorage.getItem('nakliye.preview.v1'))?.expenses ?? []).length === n, sira);
    assert.equal(await page.locator('#notice').textContent(), 'MASRAF MERKEZİN ONAYINA GÖNDERİLDİ.');
  };
  await masraf(50, true);
  await masraf(70, false);
  const kayit = () => page.evaluate(() => JSON.parse(localStorage.getItem('nakliye.preview.v1')).expenses);
  let g = await kayit();
  assert.equal(g.length, 2); assert.ok(g.every(x => x.pending));
  assert.match(g[0].receipt, /^data:image\/jpeg;base64,/); assert.ok(g[0].receipt.length < 850000, 'fiş küçültülmeli');
  assert.equal(g[1].receipt, undefined);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'sürücü ekranı taşmıyor');
  await page.screenshot({path: `${out}/onay-surucu-${width}.png`});

  // Merkez: sefer kartında onay bekleyenler görünür
  await page.goto(base + '/index.html#trips');
  await page.locator('[data-detail-trip="t1"]').first().click();
  const d = page.getByRole('dialog');
  const kar = async () => Number((await d.locator('.tc-sum div:nth-child(3) b').textContent()).replace(/[^\d-]/g, ''));
  assert.match(await d.getByRole('tab', {name: /GİDERLER/}).textContent(), /2 ONAY/);
  await d.getByRole('tab', {name: /GİDERLER/}).click();
  assert.equal(await d.locator('.tc-costs .tc-wait').count(), 2);
  await d.locator('.tc-costs summary').click();
  assert.ok(await d.locator('.tc-costs img').evaluate(i => i.complete && i.naturalWidth > 0 && i.naturalWidth <= 1280), 'fiş görünür');
  assert.equal(await page.evaluate(() => document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth), true, 'kart taşmıyor');
  await page.waitForTimeout(300); await page.screenshot({path: `${out}/onay-merkez-${width}.png`});
  const once = await kar();
  // İlki onaylanır: kâr değişmez. İkincisi reddedilir: kâr artar, kayıt silinmez.
  await d.locator('.tc-wait').first().getByRole('button', {name: 'ONAYLA'}).click();
  await d.locator('.tc-costs .tc-wait').nth(1).waitFor({state: 'detached'});
  assert.equal(await kar(), once);
  await d.locator('.tc-wait').getByRole('button', {name: 'REDDET'}).click();
  await d.locator('.tc-costs .tc-red').waitFor();
  assert.ok(await kar() > once, 'reddedilen gider kârdan düşmez');
  assert.doesNotMatch(await d.getByRole('tab', {name: /GİDERLER/}).textContent(), /ONAY/);
  g = await kayit();
  assert.equal(g.length, 2, 'kayıt silinmez'); assert.deepEqual(g.map(x => [x.pending, Boolean(x.rejected)]), [[false, false], [false, true]]);
  await d.getByRole('button', {name: 'KAPAT'}).last().click();
  // Sürücü kendi ekranında sonucu görür
  await page.goto(base + '/surucu.html?firma=demo-a&surucu=d1');
  await page.getByRole('button', {name: /MASRAFLAR/}).click();
  const liste = await page.locator('main').textContent();
  assert.match(liste, /ONAYLANDI · FİŞLİ/); assert.match(liste, /REDDEDİLDİ/);
  assert.deepEqual(hatalar, [], 'sayfa hatası');
  await ctx.close();
}
await browser.close();
console.log('SÜRÜCÜ GİDERİ VE ONAY DENEMESİ GEÇTİ');
