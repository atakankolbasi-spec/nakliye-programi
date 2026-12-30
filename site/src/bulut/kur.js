// Günün kurunu alır ve formlarda hazır gelen değerleri günceller. Kullanıcı formda kuru yine elle değiştirebilir.
const ANAHTAR='nt.kur';
export function gecerli(k){
 return Boolean(k)&&/^\d{4}-\d{2}-\d{2}$/.test(k.tarih||'')&&['EUR','USD'].every(c=>Number.isFinite(k.kurlar?.[c])&&k.kurlar[c]>0&&k.kurlar[c]<100000);
}
// hedef: formların okuduğu kur nesnesi. Sonuç: {tarih,kurlar,guncel} ya da null (kur hiç alınamadı).
export async function kurAl(getir,saklama,hedef){
 let k=null,guncel=false;
 try{const yeni=await getir();if(gecerli(yeni)){k={tarih:yeni.tarih,kurlar:{EUR:yeni.kurlar.EUR,USD:yeni.kurlar.USD}};guncel=true;try{saklama.setItem(ANAHTAR,JSON.stringify(k))}catch{}}}catch{}
 if(!k)try{const eski=JSON.parse(saklama.getItem(ANAHTAR));if(gecerli(eski))k=eski}catch{}
 if(!k)return null;
 hedef.EUR=k.kurlar.EUR;hedef.USD=k.kurlar.USD;
 return {...k,guncel};
}
const sayi=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:4});
export function kurYazi(k){
 if(!k)return 'KUR ALINAMADI · FORMDAKİ KURU KONTROL EDİN';
 const [y,a,g]=k.tarih.split('-');
 return `€ ${sayi(k.kurlar.EUR)} · $ ${sayi(k.kurlar.USD)} · MERKEZ BANKASI ${g}.${a}.${y}${k.guncel?'':' · ESKİ KUR'}`;
}
