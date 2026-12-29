import {test,expect} from '@playwright/test';

for(const width of [390,1600]){
 test('driver trial, separate records, pause, expenses and delivery '+width,async({page})=>{
  test.setTimeout(60000);
  const external=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4174/')&&!r.url().startsWith('data:'))external.push(r.url())});
  await page.setViewportSize({width,height:844});
  await page.goto('/#settings');
  await page.evaluate(()=>localStorage.setItem('nakliye.preview.company','demo-b'));
  await page.locator('[href="./surucu.html"]').click();
  const act=id=>page.locator('[data-act="'+id+'"]').click();
  const fit=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await fit();
  await page.locator('[data-act="start"]').press('Enter');
  await expect(page.locator('main')).toContainText('GPS KAPALI');
  await act('pause');await page.reload();
  await expect(page.locator('#timer')).toBeVisible();
  await act('expenses');
  await page.locator('[name=amount]').fill('45.75');
  await page.locator('[name=currency]').selectOption('USD');
  await page.locator('form button').click();
  await expect(page.locator('main')).toContainText('45,75');
  await fit();await act('trip');await act('resume');await act('arrive');
  await act('finish');await expect(page.locator('#notice')).toContainText('ÖNCE CMR');
  await act('photo');await page.keyboard.press('Escape');await expect(page.locator('dialog')).not.toBeVisible();
  await act('photo');await act('sample');await act('signature');await act('sign');
  await expect(page.getByRole('alert')).toBeVisible();
  const box=await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x+12,box.y+12);await page.mouse.down();
  await page.mouse.move(box.x+88,box.y+60,{steps:4});await page.mouse.up();
  await act('sign');await act('finish');await page.reload();
  await expect(page.locator('h1')).toHaveText('TESLİM EDİLDİ');
  await fit();await act('again');await act('profile');await act('record:1');
  await expect(page.locator('dialog')).toContainText('45,75');
  await expect(page.locator('dialog img')).toBeVisible();
  expect(await page.evaluate(()=>[localStorage.getItem('nakliye.preview.company'),localStorage.getItem('nakliye.preview.v1'),localStorage.getItem('nakliye.preview.v1.demo-b')])).toEqual(['demo-b',null,null]);
  expect(errors).toEqual([]);expect(external).toEqual([]);
 });
}
