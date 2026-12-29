import { test, expect } from '@playwright/test';

test('approved dashboard loads without external requests or script errors',async({page})=>{
  const errors=[],external=[];page.on('pageerror',err=>errors.push(err.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4174'))external.push(r.url());});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'OPERASYON MERKEZİ',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'SEFER HARİTASI'})).toBeVisible();
  await expect(page.locator('.hero-finance')).toContainText('4.310.000');
  await expect(page.locator('.map-stats')).toContainText('3 AKTİF SEFER');
  await expect(page.locator('.map-demo')).toContainText('TEMSİLİ');
  expect(errors).toEqual([]);expect(external).toEqual([]);
});
test('branch, period, currency and trip filters change real totals and rows',async({page})=>{
  await page.goto('/');await page.locator('#branch').selectOption('İZMİR');
  await expect(page.locator('.hero-finance')).toContainText('420.000');
  await expect(page.locator('.trip-stream .trip-row')).toHaveCount(1);
  await page.getByRole('button',{name:'EUR',exact:true}).click();
  await expect(page.locator('.hero-finance')).toContainText('9.333');
  await page.getByRole('button',{name:'ULUSLARARASI',exact:true}).click();
  await expect(page.locator('.trip-stream .trip-row')).toHaveCount(0);
  await page.locator('#period').selectOption({label:'GEÇEN AY'});
  await expect(page.locator('.hero-finance')).toContainText('€0');
});
test('new order is saved and retained after reload, entered HTML is harmless',async({page})=>{
  await page.goto('/#orders');await page.getByRole('button',{name:'YENİ SİPARİŞ',exact:true}).click();
  await page.getByLabel('MÜŞTERİ',{exact:true}).selectOption('c1');
  await page.getByLabel('YÜKLEME ŞEHRİ').fill('<img src=x onerror=alert(1)>');
  await page.getByLabel('TESLİM ŞEHRİ').fill('Berlin');
  await page.getByLabel('YÜK AĞIRLIĞI / TON').fill('8');
  await page.getByLabel('MÜŞTERİ ÜCRETİ').fill('6000');
  await page.getByRole('button',{name:'SİPARİŞİ KAYDET'}).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.goto('/#orders');await expect(page.locator('tbody')).toContainText('SP-2010');
  await expect(page.locator('tbody img')).toHaveCount(0);
  await page.reload();await expect(page.locator('tbody')).toContainText('SP-2010');
  await expect(page.locator('tbody')).toContainText('<İMG SRC=X ONERROR=ALERT(1)>');
});
test('partial trip planning links two orders, rejects mixed branches and reserves resources',async({page})=>{
  await page.goto('/#trips');await page.getByRole('button',{name:'SEFER PLANLA',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.locator('[name="orderIds"][value="o7"]').check();
  await dialog.locator('[name="orderIds"][value="o9"]').check();
  await dialog.locator('[name="vehicleId"]').selectOption('v5');
  await dialog.locator('[name="driverId"]').selectOption('d5');
  await dialog.locator('[name="origin"]').fill('İSTANBUL');await dialog.locator('[name="destination"]').fill('İZMİR');
  await dialog.getByRole('button',{name:'SEFERİ PLANLA'}).click();await expect(dialog.locator('.form-error')).toContainText('AYNI İŞİ ALAN ŞUBEYE');
  await dialog.locator('[name="orderIds"][value="o9"]').uncheck();await dialog.locator('[name="orderIds"][value="o8"]').check();
  await dialog.getByRole('button',{name:'SEFERİ PLANLA'}).click();await expect(dialog).not.toBeVisible();
  const row=page.locator('tr').filter({hasText:'SF-1052'});await expect(row).toContainText('2 SİPARİŞ');
  await row.getByRole('button',{name:'İNCELE'}).click();await expect(dialog).toContainText('SP-2007');await expect(dialog).toContainText('SP-2008');
  await dialog.getByRole('button',{name:'YÜKLENİYOR OLARAK İŞARETLE'}).click();await expect(row).toContainText('YÜKLENİYOR');
  await page.goto('/#fleet');await expect(page.locator('tr').filter({hasText:'34 NKS 360'})).toContainText('SEFERDE');
});
test('payments cannot exceed the outstanding balance and exports are downloadable',async({page})=>{
  await page.goto('/#finance');await expect(page.getByText('RESMÎ FATURA KESİMİ İÇİN HİZMET BAĞLANTISI GEREKİYOR')).toBeVisible();
  await page.getByRole('button',{name:'TAHSİLAT KAYDET',exact:true}).click();const d=page.getByRole('dialog');
  await d.locator('[name="referenceId"]').selectOption('o1');await d.locator('[name="amount"]').fill('999999999');
  await d.getByRole('button',{name:'TAHSİLATI KAYDET',exact:true}).click();await expect(d.locator('.form-error')).toContainText('KALAN BAKİYEYİ AŞAMAZ');
  await d.locator('[name="amount"]').fill('1000');await d.getByRole('button',{name:'TAHSİLATI KAYDET',exact:true}).click();await expect(d).not.toBeVisible();
  await expect(page.locator('.list-surface').filter({has:page.getByRole('heading',{name:'TAHSİLAT TAKVİMİ'})}).locator('tr').filter({hasText:'SP-2001'})).toContainText('11.000');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'EXCEL İÇİN İNDİR'}).click();expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});
test('every screen renders with uppercase labels, no placeholders and no horizontal overflow on mobile',async({page})=>{
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.setViewportSize({width:390,height:844});
  for(const path of ['overview','orders','trips','fleet','drivers','carriers','customers','finance','branches','reports','settings']){
    await page.goto('/#'+path);await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path).toBe(true);
    const lower=await page.locator('#app').evaluate(el=>{const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;const bad=[];while(n=walk.nextNode()){if(n.parentElement.tagName==='STYLE')continue;if(/[a-zçğıöşü]/u.test(n.textContent))bad.push(n.textContent);}return bad;});
    expect(lower,path).toEqual([]);
  }
  expect(errors).toEqual([]);
});
