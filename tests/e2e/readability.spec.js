import { test, expect } from '@playwright/test';

const listingPages = ['drivers', 'fleet', 'customers', 'carriers', 'branches', 'orders', 'trips', 'finance', 'reports'];

async function assertNoSidewaysScroll(page) {
  const issues = await page.evaluate(() => {
    const failures = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) failures.push('PAGE');
    for (const wrapper of document.querySelectorAll('.table-wrap')) {
      if (wrapper.scrollWidth > wrapper.clientWidth + 1) failures.push('INNER_TABLE_SCROLL');
      for (const cell of wrapper.querySelectorAll('tbody td')) {
        const rect = cell.getBoundingClientRect();
        if (rect.left < -1 || rect.right > innerWidth + 1) failures.push('CELL_OUTSIDE_SCREEN');
        if (cell.scrollWidth > cell.clientWidth + 1) failures.push('CLIPPED_CELL');
      }
    }
    const modal = document.querySelector('dialog[open]');
    if (modal && modal.scrollWidth > modal.clientWidth + 1) failures.push('DIALOG_SCROLL');
    return [...new Set(failures)];
  });
  expect(issues).toEqual([]);
}

async function assertReadableTable(page) {
  const issues = await page.locator('.table-wrap').evaluateAll(wrappers => {
    function luminance(rgb) {
      const linear = rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
    }
    function rgba(color) { const n = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return [...n.slice(0, 3), n[3] ?? 1]; }
    function background(element) {
      const layers = []; let node = element;
      while (node) { layers.unshift(rgba(getComputedStyle(node).backgroundColor)); node = node.parentElement; }
      return layers.reduce((back, layer) => layer.slice(0, 3).map((v, i) => v * layer[3] + back[i] * (1 - layer[3])), [12, 14, 16]);
    }
    const failures = [];
    for (const wrapper of wrappers) {
      for (const element of wrapper.querySelectorAll('td, td b, td small, td .status, td button, .cell-label')) {
        if (!element.getClientRects().length || !element.textContent.trim()) continue;
        const style = getComputedStyle(element);
        const minimum = element.classList.contains('cell-label') ? 12 : 14;
        if (parseFloat(style.fontSize) < minimum) failures.push('SMALL_TEXT');
        const foreground = rgba(style.color).slice(0, 3);
        const levels = [luminance(foreground), luminance(background(element))].sort((a, b) => a - b);
        if ((levels[1] + .05) / (levels[0] + .05) < 4.5) failures.push('LOW_TEXT_CONTRAST');
      }
      for (const button of wrapper.querySelectorAll('button')) {
        const r = button.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) failures.push('SMALL_ACTION_TARGET');
      }
    }
    return [...new Set(failures)];
  });
  expect(issues).toEqual([]);
}

async function tabTo(page, target, limit = 100) {
  for (let n = 0; n < limit; n++) {
    if (await target.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('KEYBOARD_TARGET_NOT_REACHABLE');
}

for (const viewport of [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1600, height: 1060 }]) {
  test(`${viewport.name}: all list information and actions fit, remain legible and have contrast`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of listingPages) {
      await test.step(path, async () => {
        await page.goto('/#' + path);
        await expect(page.locator('h1')).toBeVisible();
        await assertNoSidewaysScroll(page);
        await assertReadableTable(page);
        if (path === 'drivers') {
          const row = page.locator('tbody tr').filter({ hasText: 'SÜRÜCÜ E' });
          await expect(row).toContainText('CE');
          await expect(row).toContainText('İSTANBUL');
          await expect(row.getByRole('button', { name: 'SÜRÜCÜ E KARTINI DÜZENLE' })).toBeVisible();
          await expect(row.getByRole('button', { name: 'SÜRÜCÜ E KARTINI ARŞİVLE' })).toBeVisible();
          const dateText = await row.locator('td').allTextContents();
          expect(dateText.join(' ')).toMatch(/\d{2}\.\d{2}\.\d{4}/);
        }
      });
    }
  });

  test(`${viewport.name}: driver editing, archiving and restoring work entirely with keyboard`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/#overview');
    if (viewport.width === 390) {
      const menu = page.getByRole('button', { name: 'ANA MENÜYÜ AÇ' });
      await tabTo(page, menu); await page.keyboard.press('Enter');
      const link = page.getByRole('dialog').getByRole('link', { name: 'SÜRÜCÜLER', exact: true });
      await tabTo(page, link); await page.keyboard.press('Enter');
    } else {
      const link = page.getByRole('navigation', { name: 'ANA BÖLÜMLER' }).getByRole('link', { name: 'SÜRÜCÜLER', exact: true });
      await tabTo(page, link); await page.keyboard.press('Enter');
    }
    await expect(page.locator('h1')).toHaveText('SÜRÜCÜLER');
    const edit = page.locator('[data-edit-card="d5"]');
    await tabTo(page, edit); await page.keyboard.press('Enter');
    const name = page.getByRole('dialog').getByLabel('SÜRÜCÜ ADI', { exact: true });
    await expect(name).toBeFocused();
    await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.insertText('ÖRNEK SÜRÜCÜ MOBİL');
    await assertNoSidewaysScroll(page);
    const save = page.getByRole('dialog').getByRole('button', { name: 'KARTI KAYDET' });
    await tabTo(page, save); await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(edit).toBeFocused();
    await expect(page.locator('tbody')).toContainText('ÖRNEK SÜRÜCÜ MOBİL');
    await page.keyboard.press('Enter'); await expect(name).toBeFocused();
    await page.keyboard.press('Escape'); await expect(edit).toBeFocused();
    const archive = page.locator('[data-archive-card="d5"]');
    await tabTo(page, archive); await page.keyboard.press('Enter');
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'ARŞİVLE', exact: true });
    await tabTo(page, confirm); await page.keyboard.press('Enter');
    const archiveView = page.getByRole('button', { name: 'ARŞİVİ GÖSTER' });
    await expect(archiveView).toBeFocused(); await page.keyboard.press('Enter');
    const restore = page.locator('[data-restore-card="d5"]');
    await tabTo(page, restore); await page.keyboard.press('Enter');
    const activeView = page.getByRole('button', { name: 'AKTİF KARTLAR' });
    await expect(activeView).toBeFocused(); await page.keyboard.press('Enter');
    await expect(page.locator('tbody')).toContainText('ÖRNEK SÜRÜCÜ MOBİL');
    await assertNoSidewaysScroll(page);
  });
}

test('390px: keyboard focus is trapped in forms, visible, restored and retained by filters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#drivers');
  const add = page.getByRole('button', { name: 'SÜRÜCÜ EKLE', exact: true });
  await tabTo(page, add); await page.keyboard.press('Enter');
  const name = page.getByRole('dialog').getByLabel('SÜRÜCÜ ADI', { exact: true });
  await expect(name).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'KAPAT', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'KARTI KAYDET' })).toBeFocused();
  const ring = await page.evaluate(() => {
    const node = document.activeElement; const style = getComputedStyle(node);
    return { visible: node.matches(':focus-visible'), width: parseFloat(style.outlineWidth), style: style.outlineStyle };
  });
  expect(ring.visible).toBe(true); expect(ring.width).toBeGreaterThanOrEqual(3); expect(ring.style).toBe('solid');
  await page.keyboard.press('Escape'); await expect(add).toBeFocused();
  const search = page.getByRole('searchbox', { name: 'KAYITLARDA ARA' });
  await tabTo(page, search); await page.keyboard.insertText('SÜRÜCÜ E');
  await expect(page.locator('tbody tr')).toHaveCount(1); await expect(search).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace');
  await expect(page.locator('tbody tr')).toHaveCount(6);
  const period = page.locator('#period'); await period.focus();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await expect(period).toBeFocused();
  const eur = page.getByRole('button', { name: 'EUR', exact: true });
  await tabTo(page, eur); await page.keyboard.press('Enter'); await expect(eur).toBeFocused();
  await assertNoSidewaysScroll(page);
});

test('390px: long example customer and bank details wrap without hiding actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/#carriers');
  await page.getByRole('button', { name: 'TAŞIYICI EKLE', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('FİRMA ADI', { exact: true }).fill('ÖRNEK ULUSLARARASI UZUN TAŞIYICI FİRMA KARTI');
  await modal.getByLabel('ŞEHİR', { exact: true }).fill('ESKİŞEHİR');
  await modal.getByLabel('BANKA ADI', { exact: true }).fill('ÖRNEK BANKA UZUN ŞUBE AÇIKLAMASI');
  await modal.getByLabel('HESAP / IBAN', { exact: true }).fill('ORNEK-HESAP-GERCEK-DEGIL-ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  await modal.getByRole('button', { name: 'KARTI KAYDET' }).click();
  await expect(modal).not.toBeVisible();
  const row = page.locator('tbody tr').filter({ hasText: 'ÖRNEK ULUSLARARASI UZUN' });
  await expect(row).toContainText('ORNEK-HESAP-GERCEK-DEGIL-ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  await assertNoSidewaysScroll(page); await assertReadableTable(page);
  await row.getByRole('button', { name: /KARTINI DÜZENLE/ }).click();
  await expect(modal.getByLabel('HESAP / IBAN', { exact: true })).toHaveValue('ORNEK-HESAP-GERCEK-DEGIL-ABCDEFGHIJKLMNOPQRSTUVWXYZ');
});
