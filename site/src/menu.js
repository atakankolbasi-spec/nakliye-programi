// Ana menü: ekranlar beş başlık altında. Personel yalnızca yetkili olduğu ekranları görür.
export const GRUPLAR=[
 ['OPERASYON',['overview','trips','orders','loading']],
 ['TAKİP',['agenda']],
 ['FİLO',['fleet','drivers','carriers']],
 ['MÜŞTERİ VE PARA',['customers','finance']],
 ['YÖNETİM',['branches','reports','settings']],
];
const EKRAN={orders:['siparisler'],trips:['seferler'],loading:['yukleme'],agenda:['siparisler','seferler','finans'],fleet:['filo'],drivers:['suruculer'],
 carriers:['tasiyicilar'],customers:['musteriler'],finance:['finans'],reports:['raporlar'],branches:['subeler'],overview:null,settings:[]};
// yetki: {rol, ekranlar}. Yetki bilgisi yoksa (yerel örnek sürüm) her ekran açıktır.
export function izinli(sayfa,yetki){
 if(!Object.hasOwn(EKRAN,sayfa))return false;
 if(!yetki||yetki.rol==='yonetici'||EKRAN[sayfa]===null)return true;
 return EKRAN[sayfa].some(e=>(yetki.ekranlar??[]).includes(e));
}
export const menu=yetki=>GRUPLAR.map(([ad,s])=>[ad,s.filter(x=>izinli(x,yetki))]).filter(([,s])=>s.length);
