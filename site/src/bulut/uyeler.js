// Kullanıcı yönetimi penceresi: firma yöneticisi personel açar, yetki verir, şifre yeniler, hesabı kapatır.
import {css,loginName} from '../staff.js';
export const EKRANLAR={siparisler:'SİPARİŞLER',seferler:'SEFERLER',yukleme:'3B YÜKLEME',gumruk:'T1 / T2',filo:'FİLO',suruculer:'SÜRÜCÜLER',tasiyicilar:'TAŞIYICILAR',musteriler:'MÜŞTERİLER',teklifler:'TEKLİFLER',finans:'FİNANS',raporlar:'RAPORLAR',subeler:'ŞUBELER'};
const ROL={yonetici:'YÖNETİCİ',personel:'PERSONEL',surucu:'SÜRÜCÜ',musteri:'MÜŞTERİ'};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ek=`<style>
#team .kisi{display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:center}
#team .kisi b{font-size:18px;color:#fff}
#team .kisi i{font-style:normal;font-size:13px;border:1px solid #9e8051;border-radius:999px;padding:3px 10px;margin-left:8px;color:#fcd598;white-space:nowrap}
#team .kisi i.kapali{border-color:#7a4a4a;color:#ff9c9c}
#team .kisi small{grid-column:1/-1;margin:0}
#team input[type=radio]{accent-color:#ffc679;vertical-align:middle;min-height:0;width:21px;height:21px;margin:0 8px 0 0;padding:0}
#team fieldset{border:0;padding:0;margin:14px 0 0}
#team legend{font-size:14px;color:#fcd598;padding:0;margin-bottom:8px}
#team .ikili{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
</style>`;
export const ozet=u=>!u.etkin?'HESAP KAPALI':u.rol==='yonetici'?'TÜM EKRANLAR · KAYIT GİRER':u.rol!=='personel'?'PROGRAM EKRANLARINA GİRMEZ':(u.ekranlar.length?u.ekranlar.map(k=>EKRANLAR[k]??k).join(' · '):'EKRAN SEÇİLMEDİ')+(u.yazar?' · KAYIT GİRER':' · YALNIZCA GÖRÜR');
// Formdan gelen değerleri denetler; hata varsa metnini, yoksa gönderilecek kaydı döner.
export function formOku(d,mevcut){
 const kullanici_adi=mevcut?mevcut.kullanici_adi:loginName(String(d.get('kullanici_adi')??'')),ad_soyad=String(d.get('ad_soyad')??'').trim(),sifre=String(d.get('sifre')??''),rol=d.get('rol'),ekranlar=rol==='personel'?d.getAll('ekranlar'):[],yazar=rol==='yonetici'||d.has('yazar'),etkin=mevcut?d.has('etkin'):true;
 if(!/^[a-z0-9_]{3,30}$/.test(kullanici_adi))return {hata:'KULLANICI ADI 3–30 KARAKTER OLMALI; YALNIZCA İNGİLİZCE HARF, RAKAM VE ALT ÇİZGİ.'};
 if(ad_soyad.length<2||ad_soyad.length>120)return {hata:'AD SOYAD YAZIN.'};
 if(!['yonetici','personel'].includes(rol))return {hata:'GÖREV SEÇİN.'};
 if((!mevcut||sifre)&&(sifre.trim().length<12||new TextEncoder().encode(sifre).length>72))return {hata:'ŞİFRE EN AZ 12 KARAKTER OLMALI.'};
 if(rol==='personel'&&etkin&&!ekranlar.length)return {hata:'EN AZ BİR EKRAN SEÇİN.'};
 return {kullanici_adi,ad_soyad,sifre,rol,ekranlar,yazar,etkin};
}
// araclar: {liste(), ekle(kayit), guncelle(uye, kayit), sifre(kullanici_adi, sifre), ben}
export function yonet(araclar){
 const box=document.createElement('dialog');
 box.id='team';box.setAttribute('aria-label','KULLANICILAR');
 document.body.append(box);box.onclose=()=>box.remove();box.showModal();
 const frame=(title,alt)=>{
   box.innerHTML=css+ek+'<header><div><small>YÖNETİM　 /　 '+alt+'</small><h1>'+title+'</h1></div><button>KAPAT</button></header><output role="status"></output>';
   box.querySelector('button').onclick=()=>box.close();
 };
 async function list(msg=''){
   frame('KULLANICILAR','KİM NEYİ GÖRÜR');
   const status=box.querySelector('output');status.textContent='YÜKLENİYOR…';
   try{
     const users=await araclar.liste();
     status.textContent=msg;
     box.insertAdjacentHTML('beforeend','<button class="selected">+ KULLANICI EKLE</button>'+users.map(u=>'<article class="kisi"><div><b>'+esc(u.ad_soyad)+'</b><i'+(u.etkin?'':' class="kapali"')+'>'+(u.etkin?ROL[u.rol]??u.rol:'KAPALI')+'</i></div>'+(['yonetici','personel'].includes(u.rol)?'<button>DÜZENLE</button>':'<span></span>')+'<small>KULLANICI ADI: '+esc(u.kullanici_adi)+' · '+ozet(u)+'</small></article>').join(''));
     box.querySelector('.selected').onclick=()=>form();
     box.querySelectorAll('article').forEach((a,i)=>{const b=a.querySelector('button');if(b)b.onclick=()=>form(users[i])});
   }catch{status.textContent='KULLANICILAR ALINAMADI. TEKRAR DENEYİN.'}
 }
 function form(u){
   const kendisi=u&&u.kullanici_adi===araclar.ben;
   frame(u?'KULLANICIYI DÜZENLE':'KULLANICI EKLE',u?esc(u.kullanici_adi).toUpperCase():'YENİ HESAP');
   box.insertAdjacentHTML('beforeend','<form method="post"><section class="ikili"><label>AD SOYAD<input name="ad_soyad" required maxlength="120" autocomplete="off" value="'+esc(u?.ad_soyad??'')+'"></label><label>KULLANICI ADI<input name="kullanici_adi" required maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" '+(u?'readonly value="'+esc(u.kullanici_adi)+'"':'')+'><small>'+(u?'KULLANICI ADI DEĞİŞTİRİLEMEZ':'GİRİŞTE KULLANILIR · ÖRNEK: ALI_K')+'</small></label><label>'+(u?'YENİ ŞİFRE · İSTEĞE BAĞLI':'ŞİFRE')+'<input name="sifre" type="password" minlength="12" maxlength="72" autocomplete="new-password" '+(u?'':'required')+'><small>EN AZ 12 KARAKTER</small></label></section>'
     +'<fieldset><legend>GÖREV</legend><section class="ikili"><label><input type="radio" name="rol" value="personel" '+(u?.rol==='yonetici'?'':'checked')+'>PERSONEL<small>YALNIZCA SEÇTİĞİNİZ EKRANLAR</small></label><label><input type="radio" name="rol" value="yonetici" '+(u?.rol==='yonetici'?'checked':'')+'>YÖNETİCİ<small>TÜM EKRANLAR VE KULLANICI YÖNETİMİ</small></label></section></fieldset>'
     +'<fieldset data-personel><legend>GÖREBİLECEĞİ EKRANLAR</legend><section>'+Object.entries(EKRANLAR).map(([k,v])=>'<label><input type="checkbox" name="ekranlar" value="'+k+'" '+(u?.ekranlar.includes(k)?'checked':'')+'>'+v+'</label>').join('')+'</section><label><input type="checkbox" name="yazar" '+(u?.yazar?'checked':'')+'>KAYIT GİREBİLİR VE DEĞİŞTİREBİLİR<small>İŞARETLİ DEĞİLSE YALNIZCA GÖRÜR</small></label></fieldset>'
     +(u?'<fieldset><legend>HESAP</legend><label><input type="checkbox" name="etkin" '+(u.etkin?'checked':'')+(kendisi?' disabled':'')+'>HESAP AÇIK<small>'+(kendisi?'KENDİ HESABINIZI KAPATAMAZSINIZ':'KAPATILAN HESAP GİRİŞ YAPAMAZ; KAYITLARI SİLİNMEZ')+'</small></label></fieldset>':'')
     +'<output role="alert"></output><nav><button type="submit">KAYDET</button><button type="button">VAZGEÇ</button></nav></form>');
   const f=box.querySelector('form'),out=f.querySelector('output[role=alert]'),personel=f.querySelector('[data-personel]');
   const goster=()=>{personel.hidden=new FormData(f).get('rol')!=='personel'};
   f.querySelectorAll('[name=rol]').forEach(r=>r.onchange=goster);goster();
   f.querySelector('[type=button]').onclick=()=>list();
   f.oninput=()=>{out.textContent=''};
   f.onsubmit=async e=>{
     e.preventDefault();
     const d=new FormData(f);if(kendisi)d.set('etkin','on');
     const k=formOku(d,u);
     if(k.hata){out.textContent=k.hata;return}
     const btn=f.querySelector('[type=submit]');btn.disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{
       if(u){await araclar.guncelle(u,k);if(k.sifre)await araclar.sifre(u.kullanici_adi,k.sifre)}else await araclar.ekle(k);
       f.reset();await list('KAYDEDİLDİ · '+k.ad_soyad.toUpperCase());
     }catch(err){out.textContent=err.message==='zaten_var'?'BU KULLANICI ADI KULLANILIYOR. BAŞKA BİR AD YAZIN.':'KAYDEDİLEMEDİ. BİLGİLERİ VE BAĞLANTIYI KONTROL EDİN.';btn.disabled=false}
   };
   box.scrollTop=0;
 }
 list();
}
