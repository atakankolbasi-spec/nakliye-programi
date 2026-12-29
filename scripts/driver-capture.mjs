import {chromium} from 'playwright';
const browser=await chromium.launch();
const p=await browser.newPage({viewport:{width:390,height:844},locale:'tr-TR',reducedMotion:'reduce'});
p.on('pageerror',console.error);
await p.goto('http://127.0.0.1:4173/surucu.html');
await p.waitForSelector('h1',{timeout:15000});
await p.evaluate(()=>document.fonts.ready);
for(const [action,name] of Object.entries({initial:'SEFER',start:'YOL',pause:'MOLA',resume:null,arrive:'TESLIM',photo:null,sample:null,signature:null,exampleSign:'IMZA',sign:null,finish:'BITIS',profile:'PROFIL'})){

 if(action!=='initial')await p.locator('[data-act="'+action+'"]').click({timeout:15000});
 if(name){
 console.log(name,await p.evaluate(()=>[document.documentElement.scrollHeight,document.documentElement.scrollWidth]));
 await p.screenshot({path:'../../outputs/SURUCU-V1-'+name+'.png',fullPage:true});
 }
}
await browser.close();
