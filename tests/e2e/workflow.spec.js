import {test,expect} from '@playwright/test';

async function go(page,path){await page.goto('/#'+path);await expect(page.locator('h1')).toBeVisible();}
async function chooseCompany(page,label){await page.getByRole('button',{name:'ÖRNEK FİRMA SEÇ',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:label,exact:true}).click();}
async function newCard(page,type,fields){
  await page.getByRole('button',{name:type+' EKLE',exact:true}).click();const form=page.locator('#card-form');
  for(const [label,value] of Object.entries(fields)){
    const control=form.getByLabel(label,{exact:true});
    if(await control.evaluate(e=>e.tagName==='SELECT'))await control.selectOption({label:value});else await control.fill(String(value));
  }
  await form.getByRole('button',{name:'KARTI KAYDET'}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
}
async function newOrder(page,amount,weight){
  await go(page,'orders');await page.getByRole('button',{name:'YENİ SİPARİŞ',exact:true}).click();const f=page.locator('#order-form');
  await f.getByLabel('MÜŞTERİ',{exact:true}).selectOption({label:'ÖRNEK MÜŞTERİ'});
  await f.getByLabel('İŞİ ALAN ŞUBE',{exact:true}).selectOption('İSTANBUL');
  await f.getByLabel('YÜK TÜRÜ',{exact:true}).selectOption('PARSİYEL');
  await f.getByLabel('YÜKLEME ŞEHRİ').fill('BURSA');await f.getByLabel('TESLİM ŞEHRİ').fill('ANKARA');
  await f.getByLabel('YÜK AĞIRLIĞI / TON').fill(String(weight));await f.getByLabel('MÜŞTERİ ÜCRETİ').fill(String(amount));
  await f.getByRole('button',{name:'SİPARİŞİ KAYDET'}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
}
for(const size of [{name:'desktop',width:1600,height:1040},{name:'phone',width:390,height:844}]){
  test(`${size.name}: independent company, cards, partial trip, branch cost, payments and restoration`,async({page})=>{
    test.setTimeout(60000);await page.setViewportSize(size);const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await go(page,'overview');await chooseCompany(page,'ÖRNEK FİRMA B');await expect(page.locator('.hero-finance')).toContainText('₺0');
    await go(page,'branches');await newCard(page,'ŞUBE',{'ŞUBE ADI':'örnek bursa','ŞEHİR':'bursa'});
    await expect(page.locator('tbody')).toContainText('ÖRNEK BURSA');
    await go(page,'customers');await expect(page.locator('tbody')).toHaveCount(0);
    await newCard(page,'MÜŞTERİ',{'FİRMA ADI':'örnek müşteri','ŞEHİR':'istanbul','KAYITLI ADRESLER · HER SATIRA BİR ADRES':'örnek depo a\nörnek depo b'});
    await expect(page.locator('tbody')).toContainText('ÖRNEK DEPO A');
    await page.getByRole('button',{name:'ÖRNEK MÜŞTERİ KARTINI DÜZENLE'}).click();await page.getByRole('dialog').getByLabel('ŞEHİR',{exact:true}).fill('gebze');
    await page.getByRole('button',{name:'KARTI KAYDET'}).click();await expect(page.locator('tbody')).toContainText('GEBZE');
    await page.getByRole('button',{name:'ÖRNEK MÜŞTERİ KARTINI ARŞİVLE'}).click();await page.getByRole('dialog').getByRole('button',{name:'ARŞİVLE',exact:true}).click();
    await page.getByRole('button',{name:'ARŞİVİ GÖSTER'}).click();await page.getByRole('button',{name:'ÖRNEK MÜŞTERİ KARTINI GERİ AL'}).click();
    await page.getByRole('button',{name:'AKTİF KARTLAR'}).click();await expect(page.locator('tbody')).toContainText('ÖRNEK MÜŞTERİ');
    await go(page,'carriers');await newCard(page,'TAŞIYICI',{'FİRMA ADI':'örnek taşıyıcı','ŞEHİR':'bursa','BANKA ADI':'örnek banka','HESAP / IBAN':'örnek hesap'});
    await go(page,'fleet');await newCard(page,'ARAÇ',{'ÇEKİCİ PLAKASI':'16 DEM 001','DORSE PLAKASI':'16 DEM 002','BAĞLI ŞUBE':'ÖRNEK BURSA','ARAÇ / SÜRÜCÜ KAYNAĞI':'ÖRNEK TAŞIYICI'});
    await go(page,'drivers');await newCard(page,'SÜRÜCÜ',{'SÜRÜCÜ ADI':'örnek sürücü','BAĞLI ŞUBE':'ÖRNEK BURSA','ARAÇ / SÜRÜCÜ KAYNAĞI':'ÖRNEK TAŞIYICI'});
    await newOrder(page,100000,4);await newOrder(page,50000,3);
    await go(page,'orders');await page.getByRole('button',{name:'SEFER PLANLA',exact:true}).click();const f=page.locator('#trip-form');
    for(const box of await f.locator('[name="orderIds"]').all())await box.check();
    await f.getByLabel('YÜRÜTEN ŞUBE').selectOption('ÖRNEK BURSA');
    await f.getByLabel('ARAÇ',{exact:true}).selectOption({label:'16 DEM 001 · ÖRNEK TAŞIYICI'});
    await f.getByLabel('SÜRÜCÜ',{exact:true}).selectOption({label:'ÖRNEK SÜRÜCÜ'});
    await f.getByLabel('BAŞLANGIÇ ŞEHRİ').fill('BURSA');await f.getByLabel('SON TESLİM ŞEHRİ').fill('ANKARA');
    await f.getByLabel('SEFER GİDERİ / TAŞIYICI BEDELİ').fill('80000');await f.getByLabel('ŞUBELER ARASI İÇ TAŞIMA BEDELİ').fill('110000');
    await f.getByRole('button',{name:'SEFERİ PLANLA'}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
    await go(page,'overview');await expect(page.locator('.hero-finance')).toContainText('70.000');
    await page.locator('#branch').selectOption('İSTANBUL');await expect(page.locator('.hero-finance')).toContainText('40.000');
    await page.locator('#branch').selectOption('ÖRNEK BURSA');await expect(page.locator('.hero-finance')).toContainText('30.000');
    await page.locator('#branch').selectOption('ALL');
    await go(page,'finance');await page.getByRole('button',{name:'GİDER EKLE',exact:true}).click();
    await page.getByRole('dialog').getByLabel('TUTAR',{exact:true}).fill('1000');await page.getByRole('button',{name:'GİDERİ KAYDET'}).click();
    await page.getByRole('button',{name:'TAŞIYICI ÖDEMESİ',exact:true}).click();await page.getByRole('dialog').getByLabel('ÖDEME TUTARI').fill('20000');await page.getByRole('button',{name:'ÖDEMEYİ KAYDET'}).click();
    await expect(page.locator('section').filter({has:page.getByRole('heading',{name:'TAŞIYICI HESAPLARI'})})).toContainText('60.000');
    await page.getByRole('button',{name:'TAHSİLAT KAYDET',exact:true}).click();await page.getByRole('dialog').getByLabel('TAHSİLAT TUTARI').fill('20000');await page.getByRole('button',{name:'TAHSİLATI KAYDET'}).click();
    await go(page,'overview');await expect(page.locator('.hero-finance')).toContainText('69.000');
    await go(page,'reports');await expect(page.locator('tr').filter({hasText:'ÖRNEK BURSA'})).toContainText('29.000');
    await go(page,'trips');
    for(const next of ['YÜKLENİYOR','YOLDA']){await page.getByRole('button',{name:'İNCELE'}).click();await page.getByRole('dialog').getByRole('button',{name:`${next} OLARAK İŞARETLE`,exact:true}).click();}
    await page.getByRole('button',{name:'İNCELE'}).click();
    await page.getByRole('dialog').getByRole('button',{name:'TESLİM EDİLDİ OLARAK İŞARETLE',exact:true}).click();await expect(page.locator('#toast')).toContainText('ÖNCE PARSİYEL YÜKLERİN');
    for(const code of ['SP-2001','SP-2002']){await page.getByRole('dialog').getByRole('button',{name:code+' YÜKLENDİ',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:code+' TESLİM EDİLDİ',exact:true}).click();}
    await page.getByRole('dialog').getByRole('button',{name:'TESLİM EDİLDİ OLARAK İŞARETLE',exact:true}).click();
    await go(page,'fleet');await page.getByRole('button',{name:'16 DEM 001 KARTINI ARŞİVLE'}).click();await page.getByRole('dialog').getByRole('button',{name:'ARŞİVLE',exact:true}).click();
    await page.getByRole('button',{name:'ARŞİVİ GÖSTER'}).click();await page.getByRole('button',{name:'16 DEM 001 KARTINI GERİ AL'}).click();await page.getByRole('button',{name:'AKTİF KARTLAR'}).click();await expect(page.locator('tbody')).toContainText('MÜSAİT');
    await chooseCompany(page,'ÖRNEK FİRMA A');await go(page,'overview');await expect(page.locator('.hero-finance')).toContainText('4.310.000');
    await go(page,'customers');await expect(page.locator('tbody')).not.toContainText('ÖRNEK MÜŞTERİ');
    await chooseCompany(page,'ÖRNEK FİRMA B');await go(page,'overview');await page.reload();await expect(page.locator('.hero-finance')).toContainText('69.000');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
  });
}
