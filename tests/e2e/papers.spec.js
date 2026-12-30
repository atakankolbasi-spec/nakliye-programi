import {test,expect} from '@playwright/test';
for(const width of [390,1600]){
 test('sefer evrakları '+width,async({page,context})=>{
  await page.setViewportSize({width,height:900});
  await page.goto('/#trips');
  await page.locator('[data-detail-trip=t3]').click();
  await page.locator('[data-trip-tab=docs]').click();
  const opened=context.waitForEvent('page');
  await page.getByText('LADELIST · YATAY A4').click();
  const p=await opened;
  await p.setViewportSize({width,height:900});
  await p.setViewportSize({width:1600,height:900});
  await p.setViewportSize({width,height:900});
  await expect.poll(()=>p.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  await expect(p.locator('#charge')).toBeHidden();
  await expect(p.locator('tbody tr')).toHaveCount(2);
  await expect(p.locator('tfoot')).toContainText('16.000');
  await expect(p.locator('article')).toContainText('06 LJT 520');
  const pdf=async()=>{
    const text=(await p.pdf({preferCSSPageSize:true,printBackground:true})).toString('latin1');
    const [,w,h]=text.match(/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/);
    return [Math.round(+w),Math.round(+h),(text.match(/\/Type\s*\/Page\b/g)||[]).length];
  };
  expect(await pdf()).toEqual([842,595,1]);
  await p.locator('#cmr').click();
  await expect(p.locator('#charge')).toBeVisible();
  await expect(p.locator('article')).toHaveCount(2);
  expect(await pdf()).toEqual([595,842,2]);
  await p.locator('#orders').selectOption('o5');
  await expect(p.locator('article')).toHaveCount(1);
  await expect(p.locator('article')).not.toContainText('SP-2004');
  await p.locator('#edit').click();
  await p.locator('[name="1-receiver"]').fill('örnek alıcı');
  await p.locator('[name="1-pallets"]').fill('12');
  await p.locator('#save').click();
  await expect(p.locator('article')).toContainText('ÖRNEK ALICI');
  await p.reload();
  await expect(p.locator('main')).toContainText('ÖRNEK ALICI');
  await expect(p.locator('tfoot')).toContainText('26');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  await p.goto('/evrak.html?firma=demo-b&sefer=t3');
  await expect(p.locator('#error')).toContainText('SEFER AÇILAMADI');
  await expect(p.locator('article')).toHaveCount(0);
 });
}
