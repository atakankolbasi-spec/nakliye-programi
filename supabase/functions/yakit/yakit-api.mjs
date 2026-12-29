// Motorin fiyatlarını dört açık kaynaktan okur ve programa tek, sade bir yanıt verir. Kişisel ya da firma verisi taşımaz.
export const KAYNAKLAR={
 il:'https://www.kadoil.com/api/fuel-prices.php',            // Türkiye il / ilçe pompa fiyatı, TL/LT
 kapi:'https://www.und.org.tr/akaryakit-fiyatlari',           // sınır kapısı ve liman fiyatları, TL/LT
 ab:'https://www.fuel-prices.eu/ai/open-data/eu-weekly.json', // AB haftalık bülteni, EUR/LT (CC BY 4.0)
 diger:'https://www.tolls.eu/fuel-prices',                    // AB dışı Avrupa ülkeleri, EUR/LT
};
const ULKE={AL:'ARNAVUTLUK',AD:'ANDORRA',AT:'AVUSTURYA',BY:'BELARUS',BE:'BELÇİKA',BA:'BOSNA HERSEK',BG:'BULGARİSTAN',HR:'HIRVATİSTAN',CY:'KIBRIS',CZ:'ÇEKYA',DK:'DANİMARKA',EE:'ESTONYA',FI:'FİNLANDİYA',FR:'FRANSA',GE:'GÜRCİSTAN',DE:'ALMANYA',GR:'YUNANİSTAN',HU:'MACARİSTAN',IS:'İZLANDA',IE:'İRLANDA',IT:'İTALYA',XK:'KOSOVA',LV:'LETONYA',LI:'LİHTENŞTAYN',LT:'LİTVANYA',LU:'LÜKSEMBURG',MT:'MALTA',MD:'MOLDOVA',ME:'KARADAĞ',NL:'HOLLANDA',MK:'KUZEY MAKEDONYA',NO:'NORVEÇ',PL:'POLONYA',PT:'PORTEKİZ',RO:'ROMANYA',RU:'RUSYA',RS:'SIRBİSTAN',SK:'SLOVAKYA',SI:'SLOVENYA',ES:'İSPANYA',SE:'İSVEÇ',CH:'İSVİÇRE',UA:'UKRAYNA',GB:'BİRLEŞİK KRALLIK'};
const AYLAR={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
const gun=s=>/^\d{4}-\d{2}-\d{2}$/.test(s??'')?s:null;
// TL/LT için 5–500, EUR/LT için 0,2–10 dışındaki değerler kaynak hatası sayılır.
const tl=v=>{const n=Number(v);if(!(n>=5&&n<=500))throw Error('fiyat');return Math.round(n*100)/100};
const eur=v=>{const n=Number(v);return n>=0.2&&n<=10?Math.round(n*1000)/1000:null};

export function kadoilCoz(metin){
 const v=JSON.parse(metin);const tarih=gun(v.latestDate);
 if(!tarih||!Array.isArray(v.allPrices)||!v.allPrices.length)throw Error('il');
 const ham={};
 for(const r of v.allPrices){
   if(typeof r.il!=='string'||typeof r.ilce!=='string'||r.il.length>40||r.ilce.length>40)throw Error('il');
   (ham[r.il.trim()]??={})[r.ilce.trim()]=tl(r.motorin);
 }
 const iller={};
 for(const [il,ilceler] of Object.entries(ham)){
   // İl fiyatı: ilçelerde en çok görülen fiyat.
   const say={};for(const f of Object.values(ilceler))say[f]=(say[f]??0)+1;
   const fiyat=Number(Object.entries(say).sort((x,y)=>y[1]-x[1])[0][0]);
   iller[il]={fiyat,ilceler:Object.fromEntries(Object.entries(ilceler).filter(([,f])=>f!==fiyat))};
 }
 return {tarih,iller};
}
const hucreler=satir=>[...satir.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').trim());
export function undCoz(html){
 const tablo=/<table class="table table-bordered">([\s\S]*?)<\/table>/.exec(html)?.[1]??'';
 const satirlar=[...tablo.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m=>hucreler(m[1]));
 const [baslik,ilk]=satirlar;const t=/^(\d{2})-(\d{2})-(\d{4})$/.exec(ilk?.[0]??'');
 if(!baslik||baslik[0]!=='TARİH'||!t||ilk.length!==baslik.length)throw Error('kapi');
 const kapilar={};
 baslik.forEach((ad,i)=>{const n=Number(ilk[i]);if(i&&ad.length<=30&&n>=5&&n<=500)kapilar[ad]=Math.round(n*100)/100});
 if(!Object.keys(kapilar).length)throw Error('kapi');
 return {tarih:t[3]+'-'+t[2]+'-'+t[1],kapilar};
}
export function abCoz(metin){
 const v=JSON.parse(metin);const tarih=gun(v.bulletin_week);
 if(!tarih||!Array.isArray(v.countries))throw Error('ab');
 const ulkeler={};
 for(const c of v.countries){const f=eur(c.diesel_eur_l);if(ULKE[c.country_code]&&f)ulkeler[c.country_code]={ad:ULKE[c.country_code],fiyat:f,tarih:gun(c.date)??tarih}}
 if(!Object.keys(ulkeler).length)throw Error('ab');
 return {tarih,ulkeler};
}
export function tollsCoz(html){
 const t=/as of (\d{1,2})\. (\w+) (\d{4})/.exec(html);const ay=AYLAR[t?.[2].toLowerCase()];
 if(!ay)throw Error('diger');
 const tarih=t[3]+'-'+ay+'-'+t[1].padStart(2,'0');const ulkeler={};
 for(const m of html.matchAll(/id="cb-([a-z]{2})"[\s\S]{0,1500}?title="[^"]{1,60} : Diesel">€ ([\d.]+)/g)){
   const kod=m[1].toUpperCase(),f=eur(m[2]);if(ULKE[kod]&&f)ulkeler[kod]={ad:ULKE[kod],fiyat:f,tarih};
 }
 if(!Object.keys(ulkeler).length)throw Error('diger');
 return {tarih,ulkeler};
}
const COZ={il:kadoilCoz,kapi:undCoz,ab:abCoz,diger:tollsCoz};
export function hazirla(origin,getir=fetch,simdi=Date.now,omur=6*3600*1000){
 const sakli={};let zaman=null;
 const baslik={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, OPTIONS',Vary:'Origin'};
 return async req=>{
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:baslik});
   if(req.method!=='GET')return new Response(null,{status:405,headers:baslik});
   if(zaman===null||simdi()-zaman>omur){
     // Her kaynak ayrı denenir; yanıt vermeyen kaynağın son alınan değeri korunur.
     await Promise.all(Object.entries(KAYNAKLAR).map(async([ad,adres])=>{
       try{
         const res=await getir(adres,{redirect:'follow',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'Mozilla/5.0 (compatible; fiyat-okuyucu)',Accept:'*/*'}});
         if(!res.ok)throw Error();
         const metin=await res.text();
         if(metin.length>2000000)throw Error();
         sakli[ad]=COZ[ad](metin);
       }catch{}
     }));
     if(Object.keys(sakli).length)zaman=simdi();
   }
   if(!Object.keys(sakli).length)return Response.json({hata:'yakit_alinamadi'},{status:503,headers:baslik});
   const govde={
     tarih:{il:sakli.il?.tarih??null,kapi:sakli.kapi?.tarih??null,ulke:sakli.ab?.tarih??sakli.diger?.tarih??null},
     iller:sakli.il?.iller??{},kapilar:sakli.kapi?.kapilar??{},
     ulkeler:{...sakli.diger?.ulkeler,...sakli.ab?.ulkeler},
     eksik:Object.keys(KAYNAKLAR).filter(ad=>!sakli[ad]),
   };
   return Response.json(govde,{headers:{...baslik,'Cache-Control':'public, max-age=1800'}});
 };
}
