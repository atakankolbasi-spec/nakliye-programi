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
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ek=`<style>
main#team{overflow:auto;padding:0 max(4vw,18px) 40px}
#team .firma{display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:center}
#team .firma b{font-size:19px;color:#fff}
#team .firma i{font-style:normal;font-size:13px;border:1px solid #9e8051;border-radius:999px;padding:3px 10px;color:#fcd598;white-space:nowrap}
#team .firma i.uyari{border-color:#a05a4a;color:#ffb39c}
#team .firma small{grid-column:1/-1;margin:0}
#team .firma nav{grid-column:1/-1;padding:4px 0 0;gap:8px}
#team .firma nav button{font-size:14px;padding:9px 12px;min-height:44px}
#team .sayilar{display:flex;gap:10px 26px;flex-wrap:wrap;color:#c9b48c;font-size:14px;padding:4px 0 10px}
#team .sayilar b{color:#fff;font-size:22px;margin-right:6px}
#team .ikili{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
#team fieldset{border:0;padding:0;margin:14px 0 0}
#team legend{font-size:14px;color:#fcd598;padding:0;margin-bottom:8px}
</style>`;
// araclar: {liste(), ac(kayit), guncelle(firma, degisiklik), cikis(), bugun}
export function platformEkrani(araclar){
 const box=document.createElement('main');
 box.id='team';box.setAttribute('aria-label','FİRMALAR');
 document.body.replaceChildren(box);
 const bugun=()=>araclar.bugun??new Date().toISOString().slice(0,10);
 const frame=(title,alt,geri)=>{
   box.innerHTML=css+ek+'<header><div><small>PROGRAM SAHİBİ　 /　 '+alt+'</small><h1>'+title+'</h1></div><button>'+(geri?'GERİ':'ÇIKIŞ')+'</button></header><output role="status"></output>';
   box.querySelector('header button').onclick=()=>geri?list():araclar.cikis();
 };
 async function list(msg=''){
   frame('FİRMALAR','KİM KULLANIYOR, SÜRESİ NE ZAMAN BİTİYOR');
   const status=box.querySelector('output');status.textContent='YÜKLENİYOR…';
   let firmalar;
   try{firmalar=await araclar.liste()}catch{status.textContent='FİRMALAR ALINAMADI. TEKRAR DENEYİN.';return}
   status.textContent=msg;
   const d=firmalar.map(f=>firmaDurum(f,bugun()));
   box.insertAdjacentHTML('beforeend','<div class="sayilar"><span><b>'+firmalar.length+'</b>FİRMA</span><span><b>'+d.filter(x=>x.acik).length+'</b>AÇIK</span><span><b>'+d.filter(x=>x.acik&&x.uyari).length+'</b>7 GÜN İÇİNDE BİTİYOR</span><span><b>'+d.filter(x=>!x.acik).length+'</b>KAPALI</span></div><button class="selected">+ FİRMA AÇ</button>'
     +firmalar.map((f,i)=>'<article class="firma" data-kod="'+esc(f.kod)+'"><div><b>'+esc(f.ad)+'</b></div><i'+(d[i].uyari?' class="uyari"':'')+'>'+d[i].yazi+'</i><small>FİRMA KODU: '+esc(f.kod).toUpperCase()+' · '+(PAKETLER[f.paket]??esc(f.paket))+' · '+f.arac_siniri+' ARAÇ</small><nav>'
       +SURELER.slice(1).map(([g,ad])=>'<button data-gun="'+g+'">+ '+ad.replace('LIK','')+'</button>').join('')
       +(f.durum==='durduruldu'?'<button data-durum="deneme">YENİDEN AÇ</button>':'<button data-durum="durduruldu">DURDUR</button>')+'</nav></article>').join(''));
   box.querySelector('.selected').onclick=()=>form();
   box.querySelectorAll('article').forEach((a,i)=>a.querySelectorAll('nav button').forEach(b=>b.onclick=async()=>{
     const f=firmalar[i],durdur=b.dataset.durum==='durduruldu';
     if(durdur&&!confirm(f.ad.toUpperCase()+' DURDURULSUN MU? KULLANICILARI KAYIT GİREMEZ, KAYITLARI SİLİNMEZ.'))return;
     a.querySelectorAll('button').forEach(x=>x.disabled=true);status.textContent='KAYDEDİLİYOR…';
     try{
       if(b.dataset.gun){const bitis=uzat(f,Number(b.dataset.gun),bugun());await araclar.guncelle(f,{durum:'deneme',deneme_bitis:bitis});await list('SÜRE UZATILDI · '+f.ad.toUpperCase()+' · '+tr(bitis))}
       else{await araclar.guncelle(f,{durum:b.dataset.durum});await list((durdur?'DURDURULDU · ':'YENİDEN AÇILDI · ')+f.ad.toUpperCase())}
     }catch{await list('KAYDEDİLEMEDİ. BAĞLANTIYI KONTROL EDİP TEKRAR DENEYİN.')}
   }));
 }
 function form(){
   frame('FİRMA AÇ','YENİ MÜŞTERİ',true);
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
   box.scrollTop=0;
 }
 list();
}
