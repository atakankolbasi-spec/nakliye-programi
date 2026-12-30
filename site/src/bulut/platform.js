// Program sahibinin ekranı: firma açar, süresini uzatır, durdurur. Firma kullanıcıları bu ekranı görmez.
import {css,loginName} from '../staff.js';
export const PAKETLER={baslangic:'BAŞLANGIÇ',standart:'STANDART',filo:'FİLO',kurumsal:'KURUMSAL'};
// Satış süreleri: gün sayısı sunucudaki bitiş tarihine yazılır; bitince firma yalnızca görüntüler.
export const SURELER=[[14,'14 GÜN DENEME'],[30,'1 AYLIK'],[182,'6 AYLIK'],[365,'12 AYLIK']];
const GUN=86400000;
const gunFark=(tarih,bugun)=>Math.round((Date.parse(tarih+'T00:00:00Z')-Date.parse(bugun+'T00:00:00Z'))/GUN);
const tr=t=>t.split('-').reverse().join('.');

// Firmanın durumu: {acik, yazi, uyari}. Bitiş günü dahil açıktır (sunucudaki kuralla aynı).
export function firmaDurum(f,bugun){
 if(f.durum==='durduruldu')return {acik:false,yazi:'DURDURULDU',uyari:true};
 if(f.durum==='etkin')return {acik:true,yazi:'SÜRESİZ AÇIK',uyari:false};
 const kalan=gunFark(f.deneme_bitis,bugun);
 if(kalan<0)return {acik:false,yazi:'SÜRESİ BİTTİ · '+tr(f.deneme_bitis),uyari:true};
 return {acik:true,yazi:(kalan===0?'BUGÜN BİTİYOR':kalan+' GÜN KALDI')+' · '+tr(f.deneme_bitis),uyari:kalan<=7};
}
// Firma kullanıcısına program içinde gösterilen süre uyarısı; gerek yoksa boş.
export function sureUyari(firma,bugun){
 if(!firma||firma.durum!=='deneme'||!firma.deneme_bitis)return '';
 const kalan=gunFark(firma.deneme_bitis,bugun);
 if(kalan<0||kalan>7)return '';
 return kalan===0?'KULLANIM SÜRENİZ BUGÜN BİTİYOR · UZATMAK İÇİN BİZE ULAŞIN':'KULLANIM SÜRENİZ '+kalan+' GÜN SONRA BİTİYOR · UZATMAK İÇİN BİZE ULAŞIN';
}
// Süre uzatma: bitmemişse kalan sürenin üstüne, bitmişse bugünden başlar.
export function uzat(f,gun,bugun){
 const bas=f.durum==='deneme'&&f.deneme_bitis>bugun?f.deneme_bitis:bugun;
 return new Date(Date.parse(bas+'T00:00:00Z')+gun*GUN).toISOString().slice(0,10);
}
// Firma açma formunu denetler: {hata} ya da sunucuya gidecek kayıt.
export function firmaFormOku(d){
 const ad=String(d.get('ad')??'').trim(),kod=loginName(String(d.get('kod')??'')),ad_soyad=String(d.get('ad_soyad')??'').trim();
 const kullanici_adi=loginName(String(d.get('kullanici_adi')??'')),sifre=String(d.get('sifre')??'');
 const paket=String(d.get('paket')??''),arac_siniri=Number(d.get('arac_siniri')),deneme_gun=Number(d.get('sure'));
 if(ad.length<2||ad.length>120)return {hata:'FİRMA ADINI YAZIN.'};
 if(!/^[a-z0-9]{3,20}$/.test(kod))return {hata:'FİRMA KODU 3–20 HARF YA DA RAKAM OLMALI; BOŞLUK VE TÜRKÇE HARF OLMAZ.'};
 if(!(paket in PAKETLER))return {hata:'PAKETİ SEÇİN.'};
 if(!Number.isInteger(arac_siniri)||arac_siniri<1||arac_siniri>100000)return {hata:'ARAÇ SINIRINI SAYI OLARAK YAZIN.'};
 if(!SURELER.some(([g])=>g===deneme_gun))return {hata:'SÜREYİ SEÇİN.'};
 if(ad_soyad.length<2||ad_soyad.length>120)return {hata:'YÖNETİCİNİN ADINI SOYADINI YAZIN.'};
 if(!/^[a-z0-9_]{3,30}$/.test(kullanici_adi))return {hata:'KULLANICI ADI 3–30 HARF, RAKAM YA DA ALT ÇİZGİ OLMALI.'};
 if(sifre.trim().length<12||new TextEncoder().encode(sifre).length>72)return {hata:'ŞİFRE EN AZ 12 KARAKTER OLMALI.'};
 return {ad,kod,paket,arac_siniri,deneme_gun,ad_soyad,kullanici_adi,sifre};
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Ödeme defterindeki süre seçenekleri: [anahtar, yazı, eklenecek gün (sınırsızda 0)]
export const ODEME_SURELERI=[['1ay','1 AYLIK',30],['6ay','6 AYLIK',182],['12ay','12 AYLIK',365],['sinirsiz','SINIRSIZ KULLANIM',0],['diger','DİĞER',0]];
export const LISTE_FIYATI={'1ay':50,'6ay':250,'12ay':500,sinirsiz:3000};
const PARA={EUR:'€',USD:'$',TRY:'₺'};
export const paraYaz=(tutar,para='EUR')=>Number(tutar).toLocaleString('tr-TR',{minimumFractionDigits:Number.isInteger(Number(tutar))?0:2,maximumFractionDigits:2})+' '+(PARA[para]??para);
// Ödemeleri para birimine göre toplar: {EUR: 300, ...}
export function toplamlar(odemeler){
 const t={};
 for(const o of odemeler)t[o.para]=Math.round(((t[o.para]??0)+Number(o.tutar))*100)/100;
 return t;
}
export const toplamYaz=t=>Object.keys(t).length?Object.entries(t).map(([p,v])=>paraYaz(v,p)).join(' + '):'—';
// Firma listesini arama metnine ve süzgece göre daraltır. suzgec: hepsi | acik | bitiyor | kapali
export function firmaSuz(firmalar,arama,suzgec,bugun){
 const a=String(arama??'').trim().toLocaleLowerCase('tr');
 return firmalar.filter(f=>{
   const d=firmaDurum(f,bugun);
   if(suzgec==='acik'&&!d.acik)return false;
   if(suzgec==='bitiyor'&&!(d.acik&&d.uyari))return false;
   if(suzgec==='kapali'&&d.acik)return false;
   return !a||(f.ad+' '+f.kod).toLocaleLowerCase('tr').includes(a);
 });
}
// Firma düzenleme formunu denetler: {hata} ya da sunucuya gidecek değişiklik.
export function firmaDuzenOku(d){
 const ad=String(d.get('ad')??'').trim(),paket=String(d.get('paket')??''),arac_siniri=Number(d.get('arac_siniri')),durum=String(d.get('durum')??''),deneme_bitis=String(d.get('deneme_bitis')??'');
 if(ad.length<2||ad.length>120)return {hata:'FİRMA ADINI YAZIN.'};
 if(!(paket in PAKETLER))return {hata:'PAKETİ SEÇİN.'};
 if(!Number.isInteger(arac_siniri)||arac_siniri<1||arac_siniri>100000)return {hata:'ARAÇ SINIRINI SAYI OLARAK YAZIN.'};
 if(!['deneme','etkin','durduruldu'].includes(durum))return {hata:'DURUMU SEÇİN.'};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(deneme_bitis)||Number.isNaN(Date.parse(deneme_bitis+'T00:00:00Z')))return {hata:'BİTİŞ TARİHİNİ SEÇİN.'};
 return {ad,paket,arac_siniri,durum,deneme_bitis};
}
// Ödeme formunu denetler: {hata} ya da kayıt.
export function odemeFormOku(d,bugun){
 const tarih=String(d.get('tarih')??''),tutar=Number(String(d.get('tutar')??'').replace(',','.')),para=String(d.get('para')??''),sure=String(d.get('sure')??''),notu=String(d.get('notu')??'').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(tarih)||Number.isNaN(Date.parse(tarih+'T00:00:00Z'))||tarih>bugun)return {hata:'ÖDEME TARİHİNİ SEÇİN; İLERİ TARİH OLMAZ.'};
 if(!(tutar>0)||tutar>10000000)return {hata:'TUTARI SAYI OLARAK YAZIN.'};
 if(!(para in PARA))return {hata:'PARA BİRİMİNİ SEÇİN.'};
 if(!ODEME_SURELERI.some(([k])=>k===sure))return {hata:'SÜREYİ SEÇİN.'};
 if(notu.length>500)return {hata:'NOT EN ÇOK 500 HARF OLABİLİR.'};
 return {tarih,tutar:Math.round(tutar*100)/100,para,sure,notu,uzat:d.get('uzat')==='1'};
}
// Kayıt bölümünün ekrandaki adı.
const ALANLAR={'ana/orders':'SİPARİŞLER','ana/trips':'SEFERLER','ana/routeDetails':'GÜZERGÂH','ana/vehicles':'FİLO','ana/drivers':'SÜRÜCÜLER','ana/customers':'CARİLER','ana/carriers':'NAKLİYECİLER','ana/expenses':'MASRAFLAR','ana/payments':'TAHSİLAT VE ÖDEME','ana/branches':'ŞUBELER',ana:'AYARLAR',mrn:'T1 / T2 TAKİBİ',v5:'T1 / T2 TAKİBİ',watchId:'T1 / T2 TAKİBİ'};
export const alanAdi=a=>ALANLAR[a]??(/^(trial\.|load)/.test(String(a))?'YÜKLEME PLANI':'DİĞER');
const ISLEMLER={ekle:'EKLEDİ',guncelle:'DEĞİŞTİRDİ',sil:'SİLDİ'};
// "ŞİMDİ", "5 DK ÖNCE", "3 SAAT ÖNCE", "2 GÜN ÖNCE"; hiç yoksa "HİÇ".
export function neZaman(t,simdi=Date.now()){
 const d=Date.parse(t);
 if(!t||Number.isNaN(d))return 'HİÇ';
 const dk=Math.max(0,Math.floor((simdi-d)/60000));
 if(dk<2)return 'ŞİMDİ';
 if(dk<60)return dk+' DK ÖNCE';
 if(dk<1440)return Math.floor(dk/60)+' SAAT ÖNCE';
 return Math.floor(dk/1440)+' GÜN ÖNCE';
}
// Art arda aynı kişinin aynı bölümde yaptığı aynı tür işlemleri tek satırda toplar (15 dakika içinde).
export function hareketTopla(son){
 const cikti=[];
 for(const h of son){
   const o=cikti.at(-1);
   if(o&&o.kullanici_id===h.kullanici_id&&o.firma_id===h.firma_id&&o.alan===h.alan&&o.islem===h.islem&&Math.abs(Date.parse(o.ilk)-Date.parse(h.t))<900000){o.adet+=1;o.ilk=h.t}
   else cikti.push({...h,adet:1,ilk:h.t});
 }
 return cikti;
}
// Kullanıcının durumu: son 10 dakikada işlem yaptıysa ya da giriş yaptıysa "ŞU AN ÇALIŞIYOR".
export function kullaniciDurum(u,simdi=Date.now()){
 const son=Math.max(Date.parse(u.son_islem)||0,Date.parse(u.son_giris)||0);
 if(!u.etkin)return {yazi:'KAPALI',sinif:'uyari',son};
 if(!son)return {yazi:'HİÇ GİRMEDİ',sinif:'uyari',son};
 if(simdi-son<600000)return {yazi:'ŞU AN ÇALIŞIYOR',sinif:'iyi',son};
 if(simdi-son<86400000)return {yazi:'BUGÜN GİRDİ',sinif:'',son};
 if(simdi-son>14*86400000)return {yazi:Math.floor((simdi-son)/86400000)+' GÜNDÜR YOK',sinif:'uyari',son};
 return {yazi:neZaman(new Date(son).toISOString(),simdi),sinif:'',son};
}
const zaman=t=>{const d=new Date(t);return Number.isNaN(+d)?'—':d.toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})};
const ROLLER={yonetici:'YÖNETİCİ',personel:'PERSONEL',surucu:'SÜRÜCÜ'};
const ek=`<style>
main#team{overflow:auto;padding:0 max(4vw,18px) 40px}
#team .sekme{display:flex;gap:8px;flex-wrap:wrap;padding:0 0 14px;border-bottom:1px solid #393839;margin-bottom:6px}
#team .sekme button{min-height:44px;padding:9px 16px;font-size:14px;letter-spacing:.6px;border-radius:999px;position:relative}
#team .sekme button[aria-current=page]{background:linear-gradient(120deg,#ffe7b1,#e8aa59);color:#16100b;border-color:#ffe7b1}
#team .sekme b{display:inline-block;min-width:22px;margin-left:8px;padding:0 6px;border-radius:999px;background:#b3261e;color:#fff;font-size:12px;line-height:22px;text-align:center}
#team .firma{display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:center}
#team .firma b{font-size:19px;color:#fff}
#team i.rozet,#team .firma i{font-style:normal;font-size:13px;border:1px solid #9e8051;border-radius:999px;padding:3px 10px;color:#fcd598;white-space:nowrap}
#team i.rozet.uyari,#team .firma i.uyari{border-color:#a05a4a;color:#ffb39c}
#team i.rozet.iyi{border-color:#3f8f6c;color:#8fe3bd}
#team .firma small{grid-column:1/-1;margin:0}
#team .firma small.kullanim{color:#b9b1a2}
#team .firma nav{grid-column:1/-1;padding:4px 0 0;gap:8px}
#team .firma nav button{font-size:14px;padding:9px 12px;min-height:44px}
#team .sayilar{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;padding:8px 0 14px}
#team .sayilar span{display:block;background:linear-gradient(160deg,#20222a,#14161b);border:1px solid #413d36;border-radius:14px;padding:12px 14px;color:#c9b48c;font-size:12px;letter-spacing:.8px}
#team .sayilar b{display:block;color:#fff;font-size:26px;line-height:1.2;letter-spacing:0}
#team .sayilar span.uyari{border-color:#a05a4a}
#team .sayilar span.uyari b{color:#ffb39c}
#team .arac{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:6px 0 10px}
#team .arac input{flex:1 1 220px;margin:0;width:auto}
#team .arac .suzgec{display:flex;gap:6px;flex-wrap:wrap}
#team .arac .suzgec button{min-height:44px;padding:8px 13px;font-size:13px;border-radius:999px}
#team .arac .suzgec button[aria-pressed=true]{border-color:#ffe7b1;color:#ffe7b1;background:#e9b86a22}
#team .ikili{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
#team fieldset{border:0;padding:0;margin:14px 0 0}
#team legend{font-size:14px;color:#fcd598;padding:0;margin-bottom:8px}
#team select,#team textarea{font:800 16px Manrope,Arial;border:1px solid #9e8051;border-radius:10px;color:#fff;background:#14171c;padding:12px;min-height:46px;display:block;width:100%;margin:6px 0}
#team textarea{min-height:110px;resize:vertical;text-transform:none;font-weight:600;line-height:1.5}
#team h2{font:900 18px/1.3 Manrope,Arial;color:#fcd598;margin:26px 0 4px;letter-spacing:.6px}
#team .kutu{background:#191b21;border:1px solid #413d36;border-radius:14px;padding:14px 16px;margin:10px 0}
#team .kutu.bekliyor{border-style:dashed;border-color:#9e8051;color:#fcd598}
#team .satir{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:11px 0;border-bottom:1px solid #2c2e35}
#team .satir:last-child{border-bottom:0}
#team .satir b{color:#fff}
#team .satir small{margin:0;grid-column:1/-1;color:#b9b1a2}
#team .satir button{min-height:40px;padding:6px 12px;font-size:13px}
#team .sohbet{display:grid;grid-template-columns:1fr auto;gap:4px 12px;width:100%;text-align:left;text-transform:uppercase;border-radius:14px;margin:8px 0;padding:13px 15px;background:#191b21;border-color:#413d36}
#team .sohbet.yeni{border-color:#e8aa59;background:#221c12}
#team .sohbet b{color:#fff;font-size:16px}
#team .sohbet small{margin:0;grid-column:1/-1;color:#b9b1a2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#team .akis{display:flex;flex-direction:column;gap:9px;max-height:52dvh;overflow:auto;padding:12px;background:#0f1115;border:1px solid #2c2e35;border-radius:14px;margin:10px 0}
#team .akis p{margin:0;max-width:82%;padding:9px 12px;border-radius:13px;font-size:14px;line-height:1.5;white-space:pre-wrap;background:#1d1f24;border:1px solid #33363d;align-self:flex-start}
#team .akis p small{margin:0 0 2px;font-size:10px;letter-spacing:1px;color:#b9b1a2}
#team .akis p.y{align-self:flex-end;background:linear-gradient(120deg,#ffe7b1,#e8aa59);color:#16100b;border:0}
#team .akis p.y small{color:#4a3510}
#team .akis p.a{border-color:#5a4a2c}
#team .yanit{display:flex;gap:8px;align-items:flex-end}
#team .yanit textarea{min-height:56px;margin:0}
#team .yanit button{min-height:56px}
#team table{width:100%;border-collapse:collapse;font-size:14px}
#team th,#team td{text-align:left;padding:10px 8px;border-bottom:1px solid #2c2e35;vertical-align:top}
#team th{color:#c9b48c;font-size:12px;letter-spacing:.8px}
#team td.sag,#team th.sag{text-align:right;white-space:nowrap}
#team .tablo{overflow-x:auto}
#team .cubuklar{display:flex;align-items:flex-end;gap:6px;height:120px;padding:8px 0 0}
#team .cubuklar div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;min-width:0;height:100%}
#team .cubuklar i{display:block;width:100%;max-width:38px;border-radius:6px 6px 0 0;background:linear-gradient(180deg,#ffe7b1,#e8aa59);min-height:2px}
#team .cubuklar small{margin:0;font-size:10px;color:#b9b1a2;white-space:nowrap}
#team .cubuklar b{font-size:11px;color:#fff}
#team .oran{display:grid;grid-template-columns:minmax(110px,220px) 1fr auto;gap:10px;align-items:center;padding:7px 0;font-size:13px}
#team .oran span{height:10px;border-radius:999px;background:#2c2e35;overflow:hidden}
#team .oran span i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#ffe7b1,#e8aa59)}
#team .oran b{color:#fff}
#team .satir small b{color:#fcd598}
#team button.tehlike{border-color:#a05a4a;color:#ffb39c}
#team a{color:#fcd598}
@media(max-width:700px){#team .yanit{flex-direction:column;align-items:stretch}#team .akis p{max-width:94%}}
</style>`;
const SEKMELER=[['firmalar','FİRMALAR'],['hareketler','HAREKETLER'],['mesajlar','MESAJLAR'],['odemeler','ÖDEMELER'],['asistan','ASİSTAN']];
const BEKLIYOR='<div class="kutu bekliyor">BU BÖLÜM İÇİN SON KURULUM ADIMI BEKLENİYOR. VERİTABANI ADIMI (0008) UYGULANINCA KENDİLİĞİNDEN AÇILIR. FİRMA AÇMA, SÜRE UZATMA VE DURDURMA ŞİMDİ DE ÇALIŞIR.</div>';
// araclar: {liste(), ac(kayit), guncelle(firma, degisiklik), cikis(), bugun} — bunlar her zaman vardır.
// İsteğe bağlı (yoksa ya da veritabanı adımı kurulmamışsa ilgili bölüm "bekleniyor" der):
// hareket(), uyeler(), ozet(), odemeler(), odemeEkle(k), odemeSil(id), notlar(), notYaz(firma, k), sohbetler(), mesajlar(zid),
// yanit(zid, metin), sohbetGuncelle(zid, d), sohbetSil(zid), asistanAyar(), asistanAyarYaz(d)
export function platformEkrani(araclar){
 const box=document.createElement('main');
 box.id='team';box.setAttribute('aria-label','PROGRAM SAHİBİ PANELİ');
 document.body.replaceChildren(box);
 const bugun=()=>araclar.bugun??new Date().toISOString().slice(0,10);
 let sekme='firmalar',arama='',suzgec='hepsi',okunmamis=0,zamanlayici=null,cizim=0;
 // İsteğe bağlı veriyi alır; araç yoksa ya da sunucu tanımıyorsa null döner (bölüm "bekleniyor" olur).
 const dene=async(ad,...a)=>{if(!araclar[ad])return null;try{return await araclar[ad](...a)}catch{return null}};
 const frame=(title,alt,geri)=>{
   clearInterval(zamanlayici);zamanlayici=null;cizim+=1;
   box.innerHTML=css+ek+'<header><div><small>PROGRAM SAHİBİ　 /　 '+alt+'</small><h1>'+title+'</h1></div><button>'+(geri?'GERİ':'ÇIKIŞ')+'</button></header>'
     +(geri?'':'<div class="sekme" role="navigation" aria-label="BÖLÜMLER">'+SEKMELER.map(([k,ad])=>'<button type="button" data-sekme="'+k+'"'+(k===sekme?' aria-current="page"':'')+'>'+ad+(k==='mesajlar'&&okunmamis?'<b>'+okunmamis+'</b>':'')+'</button>').join('')+'</div>')
     +'<output role="status"></output>';
   box.querySelector('header button').onclick=()=>geri?geri():araclar.cikis();
   box.querySelectorAll('.sekme button').forEach(b=>b.onclick=()=>git(b.dataset.sekme));
   box.scrollTop=0;
   return cizim;
 };
 const git=(k,msg)=>{sekme=k;return ({firmalar:list,hareketler:hareketler,mesajlar:mesajlar,odemeler:odemeler,asistan:asistan})[k](msg)};
 const durumYaz=t=>{const o=box.querySelector('output[role=status]');if(o)o.textContent=t};

 // ── FİRMALAR ──
 async function list(msg=''){
   sekme='firmalar';
   const c=frame('FİRMALAR','KİM KULLANIYOR, SÜRESİ NE ZAMAN BİTİYOR');
   durumYaz('YÜKLENİYOR…');
   let firmalar;
   try{firmalar=await araclar.liste()}catch{durumYaz('FİRMALAR ALINAMADI. TEKRAR DENEYİN.');return}
   const [ozet0,uyeler]=await Promise.all([dene('ozet'),dene('uyeler')]),ozet=Array.isArray(ozet0?.firmalar)?ozet0:null;
   if(c!==cizim)return;
   durumYaz(msg);
   const d=firmalar.map(f=>firmaDurum(f,bugun()));
   const oz=new Map((ozet?.firmalar??[]).map(o=>[o.id,o]));
   if(ozet&&typeof ozet.okunmamis==='number'&&ozet.okunmamis!==okunmamis){okunmamis=ozet.okunmamis;const b=box.querySelector('[data-sekme=mesajlar]');if(b)b.innerHTML='MESAJLAR'+(okunmamis?'<b>'+okunmamis+'</b>':'')}
   const gelir={};for(const o of oz.values())for(const [p,v] of Object.entries(o.odeme??{}))gelir[p]=Math.round(((gelir[p]??0)+Number(v))*100)/100;
   box.insertAdjacentHTML('beforeend','<div class="sayilar"><span><b>'+firmalar.length+'</b>FİRMA</span><span><b>'+d.filter(x=>x.acik).length+'</b>AÇIK</span><span'+(d.some(x=>x.acik&&x.uyari)?' class="uyari"':'')+'><b>'+d.filter(x=>x.acik&&x.uyari).length+'</b>7 GÜN İÇİNDE BİTİYOR</span><span><b>'+d.filter(x=>!x.acik).length+'</b>KAPALI</span>'
     +(uyeler?'<span><b>'+uyeler.filter(u=>u.etkin).length+'</b>KULLANICI</span>':'')
     +(ozet?'<span><b>'+toplamYaz(gelir)+'</b>TOPLAM ÖDEME</span><span'+(okunmamis?' class="uyari"':'')+'><b>'+okunmamis+'</b>OKUNMAMIŞ MESAJ</span>':'')+'</div>'
     +'<button class="selected">+ FİRMA AÇ</button>'
     +'<div class="arac"><input type="search" placeholder="FİRMA ADI YA DA KODU ARA" aria-label="FİRMA ARA" value="'+esc(arama)+'"><div class="suzgec" role="group" aria-label="SÜZGEÇ">'+[['hepsi','HEPSİ'],['acik','AÇIK'],['bitiyor','BİTİYOR'],['kapali','KAPALI']].map(([k,ad])=>'<button type="button" data-suzgec="'+k+'" aria-pressed="'+(k===suzgec)+'">'+ad+'</button>').join('')+'</div></div><div data-liste></div>');
   const alan=box.querySelector('[data-liste]');
   const ciz=()=>{
     const gorunen=firmaSuz(firmalar,arama,suzgec,bugun());
     alan.innerHTML=gorunen.length?gorunen.map(f=>{
       const x=firmaDurum(f,bugun()),o=oz.get(f.id);
       return '<article class="firma" data-kod="'+esc(f.kod)+'"><div><b>'+esc(f.ad)+'</b></div><i'+(x.uyari?' class="uyari"':'')+'>'+x.yazi+'</i><small>FİRMA KODU: '+esc(f.kod).toUpperCase()+' · '+(PAKETLER[f.paket]??esc(f.paket))+' · '+f.arac_siniri+' ARAÇ</small>'
         +(o?'<small class="kullanim">'+o.uye+' KULLANICI · '+o.kayit+' KAYIT · SON HAREKET: '+(o.son_hareket?zaman(o.son_hareket):'YOK')+' · ÖDEME: '+toplamYaz(o.odeme??{})+'</small>':'')
         +'<nav>'+SURELER.slice(1).map(([g,ad])=>'<button data-gun="'+g+'">+ '+ad.replace('LIK','')+'</button>').join('')
         +(f.durum==='durduruldu'?'<button data-durum="deneme">YENİDEN AÇ</button>':'<button data-durum="durduruldu">DURDUR</button>')+'<button data-detay>DETAY</button></nav></article>';
     }).join(''):'<div class="kutu">BU SÜZGEÇTE FİRMA YOK.</div>';
     alan.querySelectorAll('article').forEach(a=>{
       const f=firmalar.find(x=>x.kod===a.dataset.kod);
       a.querySelector('[data-detay]').onclick=()=>detay(f.id);
       a.querySelectorAll('nav button:not([data-detay])').forEach(b=>b.onclick=async()=>{
         const durdur=b.dataset.durum==='durduruldu';
         if(durdur&&!confirm(f.ad.toUpperCase()+' DURDURULSUN MU? KULLANICILARI KAYIT GİREMEZ, KAYITLARI SİLİNMEZ.'))return;
         a.querySelectorAll('button').forEach(x=>x.disabled=true);durumYaz('KAYDEDİLİYOR…');
         try{
           if(b.dataset.gun){const bitis=uzat(f,Number(b.dataset.gun),bugun());await araclar.guncelle(f,{durum:'deneme',deneme_bitis:bitis});await list('SÜRE UZATILDI · '+f.ad.toUpperCase()+' · '+tr(bitis))}
           else{await araclar.guncelle(f,{durum:b.dataset.durum});await list((durdur?'DURDURULDU · ':'YENİDEN AÇILDI · ')+f.ad.toUpperCase())}
         }catch{await list('KAYDEDİLEMEDİ. BAĞLANTIYI KONTROL EDİP TEKRAR DENEYİN.')}
       });
     });
   };
   ciz();
   box.querySelector('.selected').onclick=()=>form();
   box.querySelector('.arac input').oninput=e=>{arama=e.target.value;ciz()};
   box.querySelectorAll('[data-suzgec]').forEach(b=>b.onclick=()=>{suzgec=b.dataset.suzgec;box.querySelectorAll('[data-suzgec]').forEach(x=>x.setAttribute('aria-pressed',x===b));ciz()});
 }
 function form(){
   frame('FİRMA AÇ','YENİ MÜŞTERİ',()=>list());
   box.insertAdjacentHTML('beforeend','<form method="post"><fieldset><legend>FİRMA</legend><section class="ikili"><label>FİRMA ADI<input name="ad" required maxlength="120" autocomplete="off"></label><label>FİRMA KODU<input name="kod" required maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false"><small>GİRİŞTE YAZILIR · ÖRNEK: ARAS</small></label>'
     +'<label>SÜRE<select name="sure">'+SURELER.map(([g,ad])=>'<option value="'+g+'">'+ad+'</option>').join('')+'</select></label><label>PAKET<select name="paket">'+Object.entries(PAKETLER).map(([k,v])=>'<option value="'+k+'"'+(k==='standart'?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label>ARAÇ SINIRI<input name="arac_siniri" type="number" min="1" max="100000" value="50" required></label></section></fieldset>'
     +'<fieldset><legend>FİRMANIN ANA YÖNETİCİSİ</legend><section class="ikili"><label>AD SOYAD<input name="ad_soyad" required maxlength="120" autocomplete="off"></label><label>KULLANICI ADI<input name="kullanici_adi" required maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false"></label><label>İLK ŞİFRE<input name="sifre" type="text" required minlength="12" maxlength="72" autocomplete="off" spellcheck="false"><small>EN AZ 12 KARAKTER · YÖNETİCİYE SİZ İLETİRSİNİZ</small></label></section></fieldset>'
     +'<output role="alert"></output><nav><button type="submit">FİRMAYI AÇ</button><button type="button">VAZGEÇ</button></nav></form>');
   const f=box.querySelector('form'),out=f.querySelector('output[role=alert]');
   f.querySelector('[type=button]').onclick=()=>list();
   f.oninput=()=>{out.textContent=''};
   f.onsubmit=async e=>{
     e.preventDefault();
     const k=firmaFormOku(new FormData(f));
     if(k.hata){out.textContent=k.hata;return}
     const btn=f.querySelector('[type=submit]');btn.disabled=true;out.textContent='AÇILIYOR…';
     try{await araclar.ac(k);f.reset();await list('FİRMA AÇILDI · '+k.ad.toUpperCase()+' · GİRİŞ: '+k.kod.toUpperCase()+' / '+k.kullanici_adi.toUpperCase())}
     catch(err){out.textContent=err.message==='zaten_var'?'BU FİRMA KODU KULLANILIYOR. BAŞKA BİR KOD YAZIN.':'AÇILAMADI. BİLGİLERİ VE BAĞLANTIYI KONTROL EDİN.';btn.disabled=false}
   };
 }

 // ── FİRMA DETAYI ──
 async function detay(id,msg=''){
   const c=frame('FİRMA','AYARLAR, KULLANICILAR, ÖDEMELER',()=>list());
   durumYaz('YÜKLENİYOR…');
   let firmalar;
   try{firmalar=await araclar.liste()}catch{durumYaz('FİRMA ALINAMADI. TEKRAR DENEYİN.');return}
   const f=firmalar.find(x=>x.id===id);
   if(!f)return list('FİRMA BULUNAMADI.');
   const [uyeler,ozet,odemeler,notlar]=await Promise.all([dene('uyeler'),dene('ozet'),dene('odemeler'),dene('notlar')]);
   if(c!==cizim)return;
   durumYaz(msg);
   box.querySelector('h1').textContent=f.ad;
   const x=firmaDurum(f,bugun()),o=(ozet?.firmalar??[]).find(z=>z.id===id),uye=(uyeler??[]).filter(u=>u.firma_id===id),od=(odemeler??[]).filter(z=>z.firma_id===id),nt=(notlar??[]).find(z=>z.firma_id===id)??{};
   box.insertAdjacentHTML('beforeend','<div class="sayilar"><span'+(x.uyari?' class="uyari"':'')+'><b>'+x.yazi.split(' · ')[0]+'</b>DURUM</span><span><b>'+esc(f.kod).toUpperCase()+'</b>FİRMA KODU</span>'
     +(uyeler?'<span><b>'+uye.filter(u=>u.etkin).length+'</b>AÇIK KULLANICI</span>':'')+(o?'<span><b>'+o.kayit+'</b>KAYIT</span><span><b>'+o.sube+'</b>ŞUBE</span><span><b>'+(o.son_hareket?zaman(o.son_hareket).slice(0,10):'YOK')+'</b>SON HAREKET</span><span><b>'+toplamYaz(o.odeme??{})+'</b>TOPLAM ÖDEME</span>':'')+'</div>'
     +'<h2>FİRMA AYARLARI</h2><form data-ayar method="post" class="kutu" novalidate><section class="ikili"><label>FİRMA ADI<input name="ad" required maxlength="120" autocomplete="off" value="'+esc(f.ad)+'"></label>'
     +'<label>DURUM<select name="durum"><option value="deneme"'+(f.durum==='deneme'?' selected':'')+'>SÜRELİ · BİTİŞ TARİHİNE KADAR AÇIK</option><option value="etkin"'+(f.durum==='etkin'?' selected':'')+'>SINIRSIZ KULLANIM · SÜRESİZ AÇIK</option><option value="durduruldu"'+(f.durum==='durduruldu'?' selected':'')+'>DURDURULDU</option></select></label>'
     +'<label>BİTİŞ TARİHİ<input name="deneme_bitis" type="date" required value="'+esc(f.deneme_bitis)+'"><small>SÜRELİ KULLANIMDA BU GÜN DAHİL AÇIKTIR</small></label>'
     +'<label>PAKET<select name="paket">'+Object.entries(PAKETLER).map(([k,v])=>'<option value="'+k+'"'+(k===f.paket?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'
     +'<label>ARAÇ SINIRI<input name="arac_siniri" type="number" min="1" max="100000" required value="'+f.arac_siniri+'"></label></section><output role="alert"></output><nav><button type="submit">AYARLARI KAYDET</button></nav></form>'
     +'<h2>KULLANICILAR</h2>'+(uyeler?'<div class="kutu">'+(uye.length?uye.map(u=>'<div class="satir"><div><b>'+esc(u.ad_soyad)+'</b></div><i class="rozet'+(u.etkin?' iyi':' uyari')+'">'+(u.etkin?'AÇIK':'KAPALI')+'</i><small>'+(ROLLER[u.rol]??esc(u.rol))+' · GİRİŞ: '+esc(f.kod).toUpperCase()+' / '+esc(u.kullanici_adi).toUpperCase()+'</small></div>').join(''):'KULLANICI YOK.')+'</div><small>KULLANICI EKLEME, YETKİ VE ŞİFRE İŞLEMLERİNİ FİRMANIN KENDİ YÖNETİCİSİ PROGRAMIN İÇİNDEN YAPAR.</small>':'<div class="kutu">KULLANICI LİSTESİ ALINAMADI.</div>')
     +'<h2>YETKİLİ VE NOT</h2>'+(notlar?'<form data-not method="post" class="kutu"><section class="ikili"><label>YETKİLİ KİŞİ<input name="yetkili" maxlength="120" autocomplete="off" value="'+esc(nt.yetkili)+'"></label><label>TELEFON<input name="telefon" maxlength="40" autocomplete="off" inputmode="tel" value="'+esc(nt.telefon)+'"></label><label>E-POSTA<input name="eposta" maxlength="160" autocomplete="off" inputmode="email" value="'+esc(nt.eposta)+'"></label></section><label>NOT<textarea name="notu" maxlength="4000">'+esc(nt.notu)+'</textarea></label><output role="alert"></output><nav><button type="submit">NOTU KAYDET</button></nav></form>':BEKLIYOR)
     +'<h2>ÖDEMELER</h2>'+(odemeler?odemeFormu(true)+'<div class="kutu" data-odemeler>'+odemeSatirlari(od,null)+'</div>':BEKLIYOR));
   const ayar=box.querySelector('[data-ayar]');
   ayar.oninput=()=>{ayar.querySelector('output').textContent=''};
   ayar.onsubmit=async e=>{
     e.preventDefault();
     const k=firmaDuzenOku(new FormData(ayar)),out=ayar.querySelector('output');
     if(k.hata){out.textContent=k.hata;return}
     if(k.durum==='durduruldu'&&f.durum!=='durduruldu'&&!confirm(f.ad.toUpperCase()+' DURDURULSUN MU? KULLANICILARI KAYIT GİREMEZ, KAYITLARI SİLİNMEZ.'))return;
     ayar.querySelector('button').disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{await araclar.guncelle(f,k);await detay(id,'AYARLAR KAYDEDİLDİ · '+k.ad.toUpperCase())}
     catch{out.textContent='KAYDEDİLEMEDİ. BAĞLANTIYI KONTROL EDİP TEKRAR DENEYİN.';ayar.querySelector('button').disabled=false}
   };
   const nf=box.querySelector('[data-not]');
   if(nf)nf.onsubmit=async e=>{
     e.preventDefault();
     const v=new FormData(nf),out=nf.querySelector('output');
     nf.querySelector('button').disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{await araclar.notYaz(f,{yetkili:String(v.get('yetkili')).trim(),telefon:String(v.get('telefon')).trim(),eposta:String(v.get('eposta')).trim(),notu:String(v.get('notu')).trim()});await detay(id,'NOT KAYDEDİLDİ')}
     catch{out.textContent='KAYDEDİLEMEDİ. BİLGİLERİ KONTROL EDİP TEKRAR DENEYİN.';nf.querySelector('button').disabled=false}
   };
   odemeBagla(()=>f,()=>detay(id,'ÖDEME KAYDEDİLDİ'),()=>detay(id,'ÖDEME SİLİNDİ'));
 }
 // Ödeme ekleme formu. tekFirma doğruysa firma seçimi gösterilmez.
 const odemeFormu=(tekFirma,firmalar=[])=>'<form data-odeme method="post" class="kutu" novalidate><section class="ikili">'
   +(tekFirma?'':'<label>FİRMA<select name="firma" required><option value="">SEÇİN</option>'+firmalar.map(f=>'<option value="'+esc(f.id)+'">'+esc(f.ad)+'</option>').join('')+'</select></label>')
   +'<label>SÜRE<select name="sure">'+ODEME_SURELERI.map(([k,ad])=>'<option value="'+k+'">'+ad+(LISTE_FIYATI[k]?' · '+paraYaz(LISTE_FIYATI[k]):'')+'</option>').join('')+'</select></label>'
   +'<label>TUTAR<input name="tutar" required inputmode="decimal" autocomplete="off" value="'+LISTE_FIYATI['1ay']+'"></label><label>PARA BİRİMİ<select name="para"><option value="EUR">EURO (€)</option><option value="USD">DOLAR ($)</option><option value="TRY">TÜRK LİRASI (₺)</option></select></label>'
   +'<label>ÖDEME TARİHİ<input name="tarih" type="date" required max="'+bugun()+'" value="'+bugun()+'"></label><label>NOT<input name="notu" maxlength="500" autocomplete="off" placeholder="ÖRNEK: HAVALE"></label></section>'
   +'<label><input type="checkbox" name="uzat" value="1" checked>FİRMANIN SÜRESİNİ DE BU ÖDEMEYE GÖRE UZAT</label><output role="alert"></output><nav><button type="submit">ÖDEMEYİ KAYDET</button></nav><small>BU DEFTER YALNIZCA KAYIT TUTAR; ÖDEME ALMAZ.</small></form>';
 const odemeSatirlari=(liste,firmaAd)=>liste.length?liste.map(o=>'<div class="satir" data-odeme-id="'+esc(o.id)+'"><div><b>'+paraYaz(o.tutar,o.para)+'</b>'+(firmaAd?' · '+esc(firmaAd(o.firma_id)):'')+'</div><button type="button" class="tehlike">SİL</button><small>'+tr(o.tarih)+' · '+(ODEME_SURELERI.find(([k])=>k===o.sure)?.[1]??esc(o.sure))+(o.notu?' · '+esc(o.notu):'')+'</small></div>').join(''):'KAYITLI ÖDEME YOK.';
 function odemeBagla(firmaBul,sonraEkle,sonraSil){
   const of=box.querySelector('[data-odeme]');
   if(!of)return;
   of.querySelector('[name=sure]').onchange=e=>{const v=LISTE_FIYATI[e.target.value];if(v)of.querySelector('[name=tutar]').value=v};
   of.oninput=()=>{of.querySelector('output').textContent=''};
   of.onsubmit=async e=>{
     e.preventDefault();
     const v=new FormData(of),k=odemeFormOku(v,bugun()),out=of.querySelector('output'),f=firmaBul(String(v.get('firma')??''));
     if(!f){out.textContent='FİRMAYI SEÇİN.';return}
     if(k.hata){out.textContent=k.hata;return}
     of.querySelector('[type=submit]').disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{
       await araclar.odemeEkle({firma_id:f.id,tarih:k.tarih,tutar:k.tutar,para:k.para,sure:k.sure,notu:k.notu});
       if(k.uzat){
         const gun=ODEME_SURELERI.find(([s])=>s===k.sure)[2];
         if(k.sure==='sinirsiz')await araclar.guncelle(f,{durum:'etkin'});
         else if(gun)await araclar.guncelle(f,{durum:'deneme',deneme_bitis:uzat(f,gun,bugun())});
       }
       await sonraEkle();
     }catch{out.textContent='KAYDEDİLEMEDİ. BİLGİLERİ VE BAĞLANTIYI KONTROL EDİN.';of.querySelector('[type=submit]').disabled=false}
   };
   box.querySelectorAll('[data-odeme-id] button').forEach(b=>b.onclick=async()=>{
     if(!confirm('BU ÖDEME KAYDI SİLİNSİN Mİ? FİRMANIN SÜRESİ DEĞİŞMEZ.'))return;
     b.disabled=true;
     try{await araclar.odemeSil(b.closest('[data-odeme-id]').dataset.odemeId);await sonraSil()}catch{durumYaz('SİLİNEMEDİ. TEKRAR DENEYİN.');b.disabled=false}
   });
 }

 // ── HAREKETLER: kim ne yapıyor ──
 let hFirma='',hGorunum='kullanici';
 async function hareketler(){
   sekme='hareketler';
   const c=frame('HAREKETLER','KİM NE ZAMAN GİRDİ, NE YAPTI');
   durumYaz('YÜKLENİYOR…');
   let firmalar;
   try{firmalar=await araclar.liste()}catch{durumYaz('HAREKETLER ALINAMADI. TEKRAR DENEYİN.');return}
   let h;
   // yenile doğruysa sunucudan yeniden alınır; değilse eldeki veriyle hemen çizilir.
   const ciz=async yenile=>{
     if(yenile||!h){h=await dene('hareket');if(c!==cizim)return;durumYaz('')}
     box.querySelector('[data-hareket]')?.remove();
     if(!h||!Array.isArray(h.kullanicilar)){box.insertAdjacentHTML('beforeend','<div data-hareket><div class="kutu bekliyor">BU EKRAN İÇİN SON KURULUM ADIMI BEKLENİYOR. VERİTABANI ADIMI (0009) UYGULANINCA KENDİLİĞİNDEN AÇILIR.</div></div>');clearInterval(zamanlayici);zamanlayici=null;return}
     const simdi=Date.now(),fad=id=>firmalar.find(f=>f.id===id)?.ad??'SİLİNMİŞ FİRMA',kisi=new Map(h.kullanicilar.map(u=>[u.kullanici_id,u]));
     const kul=h.kullanicilar.filter(u=>!hFirma||u.firma_id===hFirma).map(u=>({...u,d:kullaniciDurum(u,simdi)})).sort((a,b)=>b.d.son-a.d.son);
     const son=hareketTopla(h.son.filter(x=>!hFirma||x.firma_id===hFirma)).slice(0,120);
     const bol=new Map();for(const b of h.bolumler)if(!hFirma||b.firma_id===hFirma)bol.set(alanAdi(b.alan),(bol.get(alanAdi(b.alan))??0)+Number(b.islem));
     const bolSirali=[...bol].sort((a,b)=>b[1]-a[1]),bolEn=Math.max(1,...bolSirali.map(x=>x[1]));
     const gunEn=Math.max(1,...h.gunler.map(g=>Number(g.islem)));
     const firmaSon=new Map();for(const x of h.son)if(!firmaSon.has(x.firma_id))firmaSon.set(x.firma_id,x.t);
     const sessiz=firmalar.filter(f=>firmaDurum(f,bugun()).acik&&!(Date.parse(firmaSon.get(f.id))>simdi-7*86400000));
     box.insertAdjacentHTML('beforeend','<div data-hareket><div class="sayilar"><span class="'+(kul.some(u=>u.d.sinif==='iyi')?'':'')+'"><b>'+kul.filter(u=>u.d.yazi==='ŞU AN ÇALIŞIYOR').length+'</b>ŞU AN ÇALIŞAN</span><span><b>'+kul.filter(u=>u.d.son>simdi-86400000).length+'</b>SON 24 SAATTE GİREN</span><span><b>'+kul.reduce((t,u)=>t+Number(u.islem_bugun),0)+'</b>BUGÜNKÜ İŞLEM</span><span><b>'+kul.reduce((t,u)=>t+Number(u.islem_7),0)+'</b>SON 7 GÜN İŞLEM</span>'
       +(hFirma?'':'<span'+(sessiz.length?' class="uyari"':'')+'><b>'+sessiz.length+'</b>7 GÜNDÜR SESSİZ FİRMA</span>')+'</div>'
       +'<div class="arac"><select aria-label="FİRMA SEÇ" data-hfirma style="flex:1 1 220px;width:auto;margin:0"><option value="">BÜTÜN FİRMALAR</option>'+firmalar.map(f=>'<option value="'+esc(f.id)+'"'+(f.id===hFirma?' selected':'')+'>'+esc(f.ad)+'</option>').join('')+'</select>'
       +'<div class="suzgec" role="group" aria-label="GÖRÜNÜM">'+[['kullanici','KULLANICILAR'],['akis','SON İŞLEMLER'],['ozet','ÖZET']].map(([k,ad])=>'<button type="button" data-gorunum="'+k+'" aria-pressed="'+(k===hGorunum)+'">'+ad+'</button>').join('')+'</div></div>'
       +(hGorunum==='kullanici'?'<div class="kutu">'+(kul.length?kul.map(u=>'<div class="satir" data-kullanici="'+esc(u.kullanici_adi)+'"><div><b>'+esc(u.ad_soyad)+'</b> · '+esc(fad(u.firma_id))+'</div><i class="rozet '+u.d.sinif+'">'+u.d.yazi+'</i><small>'+(ROLLER[u.rol]??esc(u.rol))+' · SON GİRİŞ: <b>'+(u.son_giris?zaman(u.son_giris):'HİÇ')+'</b> · SON İŞLEM: <b>'+(u.son_islem?zaman(u.son_islem):'YOK')+'</b> · BUGÜN '+u.islem_bugun+' · 7 GÜNDE '+u.islem_7+' İŞLEM</small></div>').join(''):'KULLANICI YOK.')+'</div>'
        :hGorunum==='akis'?'<div class="kutu">'+(son.length?son.map(x=>{const u=kisi.get(x.kullanici_id);return '<div class="satir"><div><b>'+esc(u?.ad_soyad??'SİSTEM')+'</b> · '+alanAdi(x.alan)+' · '+(x.adet>1?x.adet+' KAYIT ':'')+(ISLEMLER[x.islem]??esc(x.islem))+'</div><i class="rozet">'+neZaman(x.t,simdi)+'</i><small>'+esc(fad(x.firma_id))+' · '+zaman(x.t)+'</small></div>'}).join(''):'HENÜZ İŞLEM YOK. FİRMALAR KAYIT GİRDİKÇE BURADA GÖRÜNÜR.')+'</div><small>KAYITLARIN İÇERİĞİ GÖSTERİLMEZ; YALNIZCA KİMİN, HANGİ BÖLÜMDE, NE ZAMAN İŞLEM YAPTIĞI GÖRÜNÜR.</small>'
        :'<h2>SON 14 GÜN</h2><div class="kutu"><div class="cubuklar" role="img" aria-label="GÜNLÜK İŞLEM SAYISI">'+(h.gunler.length?h.gunler.map(g=>'<div><b>'+g.islem+'</b><i style="height:'+Math.round(Number(g.islem)/gunEn*100)+'%"></i><small>'+String(g.gun).slice(8,10)+'.'+String(g.gun).slice(5,7)+'</small></div>').join(''):'İŞLEM YOK.')+'</div><small>BÜTÜN FİRMALARIN GÜNLÜK İŞLEM SAYISI</small></div>'
          +'<h2>EN ÇOK KULLANILAN BÖLÜMLER · SON 30 GÜN</h2><div class="kutu">'+(bolSirali.length?bolSirali.map(([ad,n])=>'<div class="oran"><div>'+ad+'</div><span><i style="width:'+Math.round(n/bolEn*100)+'%"></i></span><b>'+n+'</b></div>').join(''):'İŞLEM YOK.')+'</div>'
          +(hFirma?'':'<h2>7 GÜNDÜR İŞLEM YAPMAYAN AÇIK FİRMALAR</h2><div class="kutu">'+(sessiz.length?sessiz.map(f=>'<div class="satir"><div><b>'+esc(f.ad)+'</b></div><i class="rozet uyari">'+(firmaSon.get(f.id)?neZaman(firmaSon.get(f.id),simdi):'İŞLEM YOK')+'</i><small>FİRMA KODU: '+esc(f.kod).toUpperCase()+' · ARAMAK İYİ OLABİLİR</small></div>').join(''):'HEPSİ ÇALIŞIYOR.')+'</div>'))
       +'</div>');
     box.querySelector('[data-hfirma]').onchange=e=>{hFirma=e.target.value;ciz(false)};
     box.querySelectorAll('[data-gorunum]').forEach(b=>b.onclick=()=>{hGorunum=b.dataset.gorunum;ciz(false)});
   };
   await ciz(true);
   if(c===cizim&&!zamanlayici)zamanlayici=setInterval(()=>{if(!document.hidden&&document.activeElement?.tagName!=='SELECT')ciz(true)},30000);
 }

 // ── ÖDEMELER ──
 async function odemeler(msg=''){
   sekme='odemeler';
   const c=frame('ÖDEMELER','KİM NE ZAMAN NE ÖDEDİ');
   durumYaz('YÜKLENİYOR…');
   let firmalar;
   try{firmalar=await araclar.liste()}catch{durumYaz('ÖDEMELER ALINAMADI. TEKRAR DENEYİN.');return}
   const liste=await dene('odemeler');
   if(c!==cizim)return;
   durumYaz(msg);
   if(!liste){box.insertAdjacentHTML('beforeend',BEKLIYOR);return}
   const ay=bugun().slice(0,7),yil=bugun().slice(0,4),ad=id=>firmalar.find(f=>f.id===id)?.ad??'SİLİNMİŞ FİRMA';
   const aylar=new Map();
   for(const o of liste){const k=o.tarih.slice(0,7);aylar.set(k,[...(aylar.get(k)??[]),o])}
   box.insertAdjacentHTML('beforeend','<div class="sayilar"><span><b>'+toplamYaz(toplamlar(liste.filter(o=>o.tarih.startsWith(ay))))+'</b>BU AY</span><span><b>'+toplamYaz(toplamlar(liste.filter(o=>o.tarih.startsWith(yil))))+'</b>BU YIL</span><span><b>'+toplamYaz(toplamlar(liste))+'</b>TOPLAM</span><span><b>'+liste.length+'</b>ÖDEME KAYDI</span></div>'
     +'<h2>ÖDEME EKLE</h2>'+odemeFormu(false,firmalar)
     +'<h2>AY AY</h2><div class="kutu tablo"><table><thead><tr><th>AY</th><th class="sag">ÖDEME</th><th class="sag">TOPLAM</th></tr></thead><tbody>'+([...aylar].map(([k,v])=>'<tr><td>'+k.split('-').reverse().join('.')+'</td><td class="sag">'+v.length+'</td><td class="sag">'+toplamYaz(toplamlar(v))+'</td></tr>').join('')||'<tr><td colspan="3">KAYIT YOK.</td></tr>')+'</tbody></table></div>'
     +'<h2>BÜTÜN ÖDEMELER</h2><div class="kutu" data-odemeler>'+odemeSatirlari(liste,ad)+'</div>');
   odemeBagla(id=>firmalar.find(f=>f.id===id),()=>odemeler('ÖDEME KAYDEDİLDİ'),()=>odemeler('ÖDEME SİLİNDİ'));
 }

 // ── MESAJLAR ──
 async function mesajlar(msg='',arsiv=false){
   sekme='mesajlar';
   const c=frame('MESAJLAR','SİTEDEKİ ASİSTANA YAZANLAR');
   durumYaz('YÜKLENİYOR…');
   const ciz=async ilk=>{
     const liste=await dene('sohbetler');
     if(c!==cizim)return;
     if(ilk)durumYaz(msg);
     box.querySelector('[data-mesaj]')?.remove();
     if(!liste){box.insertAdjacentHTML('beforeend','<div data-mesaj>'+BEKLIYOR+'</div>');clearInterval(zamanlayici);return}
     okunmamis=liste.filter(k=>k.okunmamis>0&&!k.arsiv).length;
     const b=box.querySelector('[data-sekme=mesajlar]');if(b)b.innerHTML='MESAJLAR'+(okunmamis?'<b>'+okunmamis+'</b>':'');
     const gorunen=liste.filter(k=>!!k.arsiv===arsiv);
     box.insertAdjacentHTML('beforeend','<div data-mesaj><div class="arac"><div class="suzgec" role="group" aria-label="SÜZGEÇ"><button type="button" data-arsiv="0" aria-pressed="'+!arsiv+'">AÇIK SOHBETLER</button><button type="button" data-arsiv="1" aria-pressed="'+arsiv+'">ARŞİV</button></div></div>'
       +(gorunen.length?gorunen.map(k=>'<button type="button" class="sohbet'+(k.okunmamis>0?' yeni':'')+'" data-zid="'+esc(k.zid)+'"><b>'+esc(k.ad||'ZİYARETÇİ')+(k.firma?' · '+esc(k.firma):'')+'</b><i class="rozet'+(k.okunmamis>0?' uyari':'')+'">'+(k.okunmamis>0?k.okunmamis+' YENİ':zaman(k.son))+'</i><small>'+(k.telefon?'☎ '+esc(k.telefon)+' · ':'')+(k.son_kim==='m'?'':k.son_kim==='y'?'SİZ: ':'ASİSTAN: ')+esc(k.son_metin||'—')+'</small></button>').join(''):'<div class="kutu">'+(arsiv?'ARŞİVDE SOHBET YOK.':'HENÜZ MESAJ YOK. SİTEDEKİ ASİSTANA YAZANLAR BURADA GÖRÜNÜR.')+'</div>')+'</div>');
     box.querySelectorAll('[data-arsiv]').forEach(x=>x.onclick=()=>mesajlar('',x.dataset.arsiv==='1'));
     box.querySelectorAll('.sohbet').forEach(x=>x.onclick=()=>sohbet(x.dataset.zid));
   };
   await ciz(true);
   if(c===cizim&&!zamanlayici)zamanlayici=setInterval(()=>{if(!document.hidden)ciz(false)},12000);
 }
 async function sohbet(zid,msg=''){
   const c=frame('SOHBET','ZİYARETÇİYLE YAZIŞMA',()=>mesajlar());
   durumYaz('YÜKLENİYOR…');
   const kisi=(await dene('sohbetler'))?.find(k=>k.zid===zid);
   if(c!==cizim)return;
   if(!kisi)return mesajlar('SOHBET BULUNAMADI.');
   if(kisi.okunmamis>0)dene('sohbetGuncelle',zid,{okundu:true});
   durumYaz(msg);
   box.querySelector('h1').textContent=kisi.ad||'ZİYARETÇİ';
   box.insertAdjacentHTML('beforeend','<div class="kutu">'+(kisi.ad?'<div class="satir"><div><b>'+esc(kisi.ad)+'</b>'+(kisi.firma?' · '+esc(kisi.firma):'')+'</div><i class="rozet iyi">BİLGİ BIRAKTI</i><small>'+(kisi.telefon?'TELEFON: <a href="tel:'+esc(kisi.telefon.replace(/[^0-9+]/g,''))+'">'+esc(kisi.telefon)+'</a>':'')+(kisi.eposta?' · E-POSTA: '+esc(kisi.eposta):'')+'</small></div>':'ZİYARETÇİ HENÜZ ADINI VE TELEFONUNU BIRAKMADI.')
     +'<small>İLK MESAJ: '+zaman(kisi.olusturuldu)+' · DİL: '+esc(kisi.dil).toUpperCase()+' · ASİSTAN: <span data-adurum>'+(kisi.asistan?'CEVAP VERİYOR':'SUSTURULDU (SİZ YAZIYORSUNUZ)')+'</span></small></div>'
     +'<div class="akis" role="log" aria-live="polite"></div>'
     +'<form class="yanit" method="post"><textarea name="metin" maxlength="2000" required placeholder="YANITINIZI YAZIN" aria-label="YANIT"></textarea><button type="submit">YANITLA</button></form><small>YANIT YAZDIĞINIZDA ASİSTAN BU SOHBETTE SUSAR; ZİYARETÇİ YANITINIZI SİTEDEKİ PENCEREDE GÖRÜR.</small>'
     +'<nav><button type="button" data-asistan>'+(kisi.asistan?'ASİSTANI SUSTUR':'ASİSTANI YENİDEN AÇ')+'</button><button type="button" data-arsivle>'+(kisi.arsiv?'ARŞİVDEN ÇIKAR':'ARŞİVLE')+'</button><button type="button" class="tehlike" data-sil>SOHBETİ SİL</button></nav>'
     +'<form data-snot method="post" class="kutu"><label>BU KİŞİ İÇİN NOTUNUZ<textarea name="notu" maxlength="2000">'+esc(kisi.notu)+'</textarea></label><nav><button type="submit">NOTU KAYDET</button></nav></form>');
   const akis=box.querySelector('.akis');
   let son=0;
   const ciz=async()=>{
     const liste=await dene('mesajlar',zid);
     if(c!==cizim||!liste)return;
     const yeni=liste.filter(m=>m.id>son);
     if(!yeni.length)return;
     son=liste.at(-1).id;
     akis.insertAdjacentHTML('beforeend',yeni.map(m=>'<p class="'+esc(m.kim)+'"><small>'+(m.kim==='m'?'ZİYARETÇİ':m.kim==='y'?'SİZ':'ASİSTAN')+' · '+zaman(m.t)+'</small>'+esc(m.metin)+'</p>').join(''));
     akis.scrollTop=akis.scrollHeight;
   };
   await ciz();
   if(c!==cizim)return;
   zamanlayici=setInterval(()=>{if(!document.hidden)ciz()},8000);
   const yf=box.querySelector('.yanit');
   yf.onsubmit=async e=>{
     e.preventDefault();
     const alan=yf.querySelector('textarea'),metin=alan.value.trim();
     if(!metin)return;
     yf.querySelector('button').disabled=true;
     try{await araclar.yanit(zid,metin);alan.value='';durumYaz('YANIT GÖNDERİLDİ');await ciz();const a=box.querySelector('[data-asistan]');if(a)a.textContent='ASİSTANI YENİDEN AÇ';kisi.asistan=false;box.querySelector('[data-adurum]').textContent='SUSTURULDU (SİZ YAZIYORSUNUZ)'}
     catch{durumYaz('YANIT GÖNDERİLEMEDİ. TEKRAR DENEYİN.')}
     yf.querySelector('button').disabled=false;
   };
   const islem=async(d,m)=>{try{await araclar.sohbetGuncelle(zid,d);await sohbet(zid,m)}catch{durumYaz('KAYDEDİLEMEDİ. TEKRAR DENEYİN.')}};
   box.querySelector('[data-asistan]').onclick=()=>islem({asistan:!kisi.asistan},kisi.asistan?'ASİSTAN SUSTURULDU':'ASİSTAN YENİDEN AÇILDI');
   box.querySelector('[data-arsivle]').onclick=async()=>{try{await araclar.sohbetGuncelle(zid,{arsiv:!kisi.arsiv,okundu:true});await mesajlar(kisi.arsiv?'ARŞİVDEN ÇIKARILDI':'ARŞİVLENDİ')}catch{durumYaz('KAYDEDİLEMEDİ. TEKRAR DENEYİN.')}};
   box.querySelector('[data-sil]').onclick=async()=>{
     if(!confirm('BU SOHBET BÜTÜN MESAJLARIYLA SİLİNSİN Mİ? GERİ ALINAMAZ.'))return;
     try{await araclar.sohbetSil(zid);await mesajlar('SOHBET SİLİNDİ')}catch{durumYaz('SİLİNEMEDİ. TEKRAR DENEYİN.')}
   };
   const sn=box.querySelector('[data-snot]');
   sn.onsubmit=e=>{e.preventDefault();islem({notu:sn.querySelector('textarea').value},'NOT KAYDEDİLDİ')};
 }

 // ── ASİSTAN ──
 async function asistan(msg=''){
   sekme='asistan';
   const c=frame('ASİSTAN','SİTEDEKİ SOHBET YARDIMCISI');
   durumYaz('YÜKLENİYOR…');
   const ayar=await dene('asistanAyar');
   if(c!==cizim)return;
   durumYaz(msg);
   if(!ayar){box.insertAdjacentHTML('beforeend',BEKLIYOR+'<div class="kutu">ASİSTAN ŞU AN SİTEDE ÇALIŞIYOR VE SORULARI CEVAPLIYOR; ANCAK SOHBETLER KAYDEDİLMİYOR VE ZİYARETÇİ BİLGİ BIRAKAMIYOR.</div>');return}
   box.insertAdjacentHTML('beforeend','<div class="sayilar"><span'+(ayar.acik===false?' class="uyari"':'')+'><b>'+(ayar.acik===false?'KAPALI':'AÇIK')+'</b>ASİSTAN</span></div>'
     +'<form data-asistan-ayar method="post" class="kutu"><label><input type="checkbox" name="acik" value="1"'+(ayar.acik===false?'':' checked')+'>ASİSTAN SORULARI KENDİSİ CEVAPLASIN</label><small>KAPATIRSANIZ ZİYARETÇİ YALNIZCA ADINI VE TELEFONUNU BIRAKIR; SİZ ARARSINIZ.</small>'
     +'<label>ASİSTANIN BİLMESİNİ İSTEDİĞİNİZ EK BİLGİ<textarea name="ek_bilgi" maxlength="3000" placeholder="ÖRNEK: OCAK AYINDA İLK AY ÜCRETSİZ. ÇALIŞMA SAATLERİMİZ 09:00–18:00.">'+esc(ayar.ek_bilgi)+'</textarea></label><small>BURAYA YAZDIKLARINIZI ASİSTAN ZİYARETÇİLERE SÖYLEYEBİLİR. TELEFON NUMARASI YA DA ŞİFRE YAZMAYIN.</small><output role="alert"></output><nav><button type="submit">KAYDET</button></nav></form>'
     +'<h2>ASİSTAN NE YAPAR</h2><div class="kutu">SİTENİN SAĞ ALTINDAKİ PENCEREDE ZİYARETÇİNİN SORULARINI CEVAPLAR: PROGRAMIN ÖZELLİKLERİ, FİYATLAR, NASIL BAŞLANIR. SATIN ALMAK YA DA DENEMEK İSTEYENDEN AD VE TELEFON ALIR; BU KİŞİLER MESAJLAR BÖLÜMÜNE DÜŞER. ŞİFRE, İNDİRİM YA DA TELEFON NUMARASI VERMEZ. SİZ BİR SOHBETE YANIT YAZINCA O SOHBETTE SUSAR.</div>');
   const f=box.querySelector('[data-asistan-ayar]');
   f.onsubmit=async e=>{
     e.preventDefault();
     const v=new FormData(f),out=f.querySelector('output');
     f.querySelector('button').disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{await araclar.asistanAyarYaz({acik:v.get('acik')==='1',ek_bilgi:String(v.get('ek_bilgi')).trim()});await asistan('ASİSTAN AYARI KAYDEDİLDİ · SİTEYE BİR DAKİKA İÇİNDE YANSIR')}
     catch{out.textContent='KAYDEDİLEMEDİ. TEKRAR DENEYİN.';f.querySelector('button').disabled=false}
   };
 }
 list();
}
