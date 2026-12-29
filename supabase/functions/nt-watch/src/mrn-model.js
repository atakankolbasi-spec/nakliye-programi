export const normalize = value => value.replace(/\s/g,'').toUpperCase();
export const valid = value => /^\d{2}[A-Z]{2}[A-Z0-9]{14}$/.test(value);
const states = new Map([
 ['released at departure','HAREKET İZNİ VERİLDİ'],
 ['notification of crossing frontiers','SINIR GEÇİŞİ BİLDİRİLDİ'],
 ['arrived at destination','VARIŞ BİLDİRİLDİ'],
 ['control results sent by office of destination','KONTROL SONUÇLARI GÖNDERİLDİ'],
 ['discharged','İBRA BİLDİRİMİ · TEYİDİ KONTROL EDİN']
]);
const countries = new Map(Object.entries({
 turkey:'TR',türkiye:'TR',turkiye:'TR',bulgaria:'BG',romania:'RO',germany:'DE',greece:'GR',austria:'AT',hungary:'HU',serbia:'RS',netherlands:'NL',italy:'IT',france:'FR',spain:'ES',poland:'PL',croatia:'HR',slovenia:'SI',slovakia:'SK',belgium:'BE',switzerland:'CH',czechia:'CZ','czech republic':'CZ','united kingdom':'GB','north macedonia':'MK',ukraine:'UA',georgia:'GE',moldova:'MD',albania:'AL',montenegro:'ME',portugal:'PT',ireland:'IE',norway:'NO',sweden:'SE',finland:'FI',denmark:'DK',estonia:'EE',lithuania:'LT',latvia:'LV',luxembourg:'LU',cyprus:'CY',malta:'MT'
}));
const names = new Intl.DisplayNames(['tr'],{type:'region'});
export function parseRows(source, previous=[],ab=false) {
 const entries = new Map();
 function add(event){
   const key=[event.utc,event.country,event.raw.toLowerCase()].join('|');
   if(!entries.get(key)?.ab) entries.set(key,event);
 }
 previous.forEach(add);
 let count=0;
 for(const line of source.trim().split(/\r?\n/)){
   const text=line.trim().replace(/\s+/g,' ');
   if(!text || /^MRN type Country Date \(UTC\) State( Interdomain)?$/i.test(text)) continue;
   const match=text.match(/^Transit (.+?) (\d\d)\/(\d\d)\/(\d{4}) ?[-–] ?(\d\d:\d\d) (.+)$/i);
   if(!match) throw Error('YALNIZCA TRANSİT TABLOSUNUN SATIRLARINI KOPYALAYIN.');
   const [,place,d,m,y,time,raw]=match;
   const utc=y+'-'+m+'-'+d+'T'+time+'Z';
   if(!Number.isFinite(Date.parse(utc))||new Date(utc).toISOString().slice(0,16)!==utc.slice(0,16)) throw Error('HAREKET TARİHİNİ KONTROL EDİN.');
   const code=countries.get(place.toLowerCase());
   const country=(code?names.of(code):place).toLocaleUpperCase('tr-TR');
   add({...(ab?{ab:true}:{}),country,code,utc,raw,state:states.get(raw.toLowerCase())||raw.toUpperCase()});
   count++;
 }
 if(!count) throw Error('TRANSİT SATIRI BULUNAMADI.');
 return [...entries.values()].sort((a,b)=>a.utc.localeCompare(b.utc));
}
export function alertFor(r,now=Date.now()){
 if(r.proof) return 'İBRA TEYİDİ GİRİLDİ';
 if(!r.due) return 'SÜRE GİRİLMEDİ';
 const hours=(Date.parse(r.due+'Z')-now)/3600000;
 if(hours<=0) return 'SÜRE DOLDU';
 const limit=[6,12,24,48].find(x=>hours<=x);
 return limit?'SON '+limit+' SAAT':'SÜRE DEVAM EDİYOR';
}
export function proofFor(date,reference,now=Date.now()){
 const ref=reference.trim();
 if(!date&&!ref) return null;
 if(!date||!ref||!Number.isFinite(Date.parse(date+'Z'))||Date.parse(date+'Z')>now) throw Error('İBRA İÇİN GEÇERLİ TEYİT ZAMANI VE BELGE NUMARASI GİRİN.');
 return {date,ref};
}
