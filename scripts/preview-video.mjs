import {chromium} from 'playwright';
const browser=await chromium.launch();
const viewport={width:1500,height:944};
const p=await browser.newPage({viewport,locale:'tr-TR',recordVideo:{dir:'../preview',size:viewport}});
const wait=ms=>p.waitForTimeout(ms);
await p.goto('http://127.0.0.1:4173/');
await p.evaluate(()=>document.fonts.ready);
await wait(3400);
const button=p.locator('[data-action="new-order"]');
await button.hover();await wait(820);await button.click();await wait(1750);
await p.keyboard.press('Escape');await wait(380);
for(const page of ['drivers','orders','trips','fleet','finance','reports','overview']){
 const link=p.locator('.rail nav a[href="#'+page+'"]');
 await link.hover();await wait(330);await link.click();
 await p.mouse.move(2,2);await wait(page==='overview'?2700:1560);
}
const video=p.video();await p.close();await video.saveAs('../../outputs/V4-TANITIM.webm');await browser.close();
