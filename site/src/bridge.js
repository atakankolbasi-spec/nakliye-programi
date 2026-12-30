import {normalize,valid} from './mrn-model.js';
import {url,key} from './nt-public.js';
import {loginName} from './staff.js';
import {depoBagla} from './bulut/oturum.js';
import {yonet} from './bulut/uyeler.js';
import {acilis} from '../acilis/bagla.js';
import {sampleRates} from './domain.js';
import {kurAl,kurYazi} from './bulut/kur.js';
import {yakitYukle} from './yakit.js';
import {platformEkrani,sureUyari} from './bulut/platform.js';
import {izleAdres} from './bulut/izle.js';
const authKey='nt.private.session.1';
const get=()=>JSON.parse(sessionStorage.getItem(authKey)||'null');
const exit=()=>{sessionStorage.removeItem(authKey);location.reload()};
const style=document.createElement('style');
style.textContent=`
#ntLogin{position:fixed;inset:0;z-index:2147483647;background:radial-gradient(ellipse at 50% 35%,#1b1307,#000 68%);color:#fff;display:grid;place-content:center;justify-items:center;gap:8px;padding:24px 6vw;font:800 16px/1.5 Manrope,Arial,sans-serif;overflow:auto}
#ntLogin form{width:min(88vw,400px);display:grid;gap:19px}
#ntLogin img{display:block;width:min(39dvh,72vw,345px);height:auto;mix-blend-mode:screen}
#ntLogin img+form h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#ntLogin label{color:#ffe3a6;font-size:13px;letter-spacing:1.3px}
@media(max-height:600px) and (min-width:700px){#ntLogin{grid-template-columns:auto auto;align-items:center;gap:5vw}}
#ntLogin h1{font:800 34px/1.1 Manrope,Arial,sans-serif;color:#ffe5ac;border:0;padding:0;margin:0}
#ntLogin input,#ntLogin button{box-sizing:border-box;width:100%;background:#17191c;color:#fff;border:1px solid #d0ae72;border-radius:10px;padding:14px;font-size:17px;text-transform:none}
#ntLogin button{background:linear-gradient(120deg,#ffe4af,#dfa654);font-weight:800;color:#100b04;cursor:pointer}
#ntLogin output{color:#ffcb94;font-size:14px}
#ntLogin form{box-sizing:border-box;min-width:0;gap:10px}
#ntLogin strong{color:#f6ca82;letter-spacing:2px}
#ntLogin input{min-width:0;letter-spacing:normal}
#ntLogin :focus-visible{outline:3px solid #ffe0a1;outline-offset:3px}
#ntLogin button:disabled{opacity:.7;cursor:wait}
#ntLogin output:empty{display:none}
#ntLogin .ntDon{position:fixed;top:16px;left:18px;color:#ffe3a6;font-size:12px;letter-spacing:1.3px;text-decoration:none;border:1px solid #775934;border-radius:99px;padding:8px 15px;background:#0008}
#ntLogin .ntDon:hover{border-color:#ffe3a6}
#ntBar{position:relative;z-index:21;background:linear-gradient(100deg,#060607,#15110a 50%,#060607);border-bottom:1px solid #4a3d24;padding:9px 38px;display:flex;align-items:center;justify-content:flex-end;gap:6px 14px;flex-wrap:wrap;font:800 12px/1.5 Manrope,Arial,sans-serif;letter-spacing:.8px}
#ntBar b{color:#f4f1ea;font-size:13px;font-weight:800;letter-spacing:1.4px;white-space:nowrap}
#ntBar i{font-style:normal;color:#f8dfae;font-size:11.5px;letter-spacing:.5px;white-space:nowrap;padding:4px 12px;border:1px solid #775934;box-shadow:inset 0 0 14px #e9b86a14;border-radius:99px;background:#121214;min-width:0;overflow:hidden;text-overflow:ellipsis}
#ntBar i:empty{display:none}
#ntBar a,#ntBar button{color:#cfc6b4;background:none;border:0;cursor:pointer;font:inherit;letter-spacing:inherit;min-height:0;padding:5px 2px;text-decoration:none;transition:color .2s;white-space:nowrap}
#ntBar a,#ntBar button:not([data-cikis]){position:relative}
#ntBar a:after,#ntBar button:not([data-cikis]):after{content:"";position:absolute;left:2px;right:2px;bottom:0;height:2px;background:#ffda93;box-shadow:0 0 10px #ffac4e;transform:scaleX(0);transform-origin:left;transition:transform .3s}
#ntBar a:hover:after,#ntBar button:not([data-cikis]):hover:after{transform:scaleX(1)}
#ntBar a:hover,#ntBar button:hover{color:#ffe3a5}
#ntBar [data-cikis]:hover{background:linear-gradient(110deg,#ffe4ad,#eab465);color:#1d1306;border-color:#ffe4ad}
#ntBar [data-cikis]{border:1px solid #4a3d24;border-radius:99px;padding:4px 14px;color:#f8dfae;order:5}
#ntBar span{margin-right:auto;color:#7fe0b0;font-size:12px;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
#ntBar span:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;flex:none;animation:ntNabiz 1.8s infinite}
@keyframes ntNabiz{0%{box-shadow:0 0 0 0 #7fe0b099}70%{box-shadow:0 0 0 8px #7fe0b000}100%{box-shadow:0 0 0 0 #7fe0b000}}
@media(prefers-reduced-motion:reduce){#ntBar span:before{animation:none}#ntBar a:after,#ntBar button:after{transition:none}}
#ntBar.busy{position:sticky;top:0;z-index:99999}
#ntBar.busy span{color:#ffd7a6}
body:has(.rail) #ntBar{margin-left:85px}
@media(min-width:1251px){#ntBar{flex-wrap:nowrap}body:has(.rail) #ntBar{margin-left:220px}}
@media(max-width:1250px){#ntBar{padding-inline:25px}}
@media(max-width:700px){#ntBar,body:has(.rail) #ntBar{margin-left:0;padding:8px 14px;gap:6px 12px;justify-content:flex-start;font-size:11px}#ntBar span{margin-right:0}#ntBar i{flex-basis:100%;order:1;text-align:center}#ntBar a,#ntBar button{order:2}}
@media print{#ntBar{display:none}}`;
document.head.append(style);
async function grant(type,payload){
 const r=await fetch(url+'/auth/v1/token?grant_type='+type,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error'});
 if(!r.ok)throw Error('login');
 const {access_token,refresh_token,expires_in}=await r.json();
 sessionStorage.setItem(authKey,JSON.stringify({access_token,refresh_token,until:Date.now()+expires_in*1000}));
 return access_token;
}
let refreshing;
async function token(){
 const s=get();
 if(!s)throw Error('signed out');
 if(s.until>Date.now()+45000)return s.access_token;
 return refreshing??=grant('refresh_token',{refresh_token:s.refresh_token}).finally(()=>{refreshing=null});
}
async function api(path,method='GET',body){
 const response=await fetch(url+'/rest/v1/'+path,{method,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(17000),
 headers:{apikey:key,Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
 if(!response.ok)throw Error('cloud');
 if(response.status!==204)return response.json();
}
function gate(){
 sessionStorage.removeItem(authKey);
 const box=document.createElement('div');
 box.id='ntLogin';
 box.innerHTML=`<img src="${new URL('../acilis/logo.png',import.meta.url).href}" alt="TRUCK OPERATION" width="1254" height="1254"><form method="post">
 <h1>PROGRAM GİRİŞİ</h1>
 <label for="ntFirm">FİRMA KODU</label>
 <input id="ntFirm" name="firm" required maxlength="20" autocomplete="organization" autocapitalize="none" spellcheck="false">
 <label for="ntUser">KULLANICI ADI</label>
 <input id="ntUser" name="username" required maxlength="64" autocomplete="username" autocapitalize="none" spellcheck="false">
 <label for="ntPassword">ŞİFRE</label>
 <input type="password" id="ntPassword" name="password" required autocomplete="current-password">
 <button type="submit">GİRİŞ YAP　→</button><output role="status"></output></form>`;
 document.body.replaceChildren(box);
 acilis(box);
 // Ana adreste girişten tanıtım sayfasına dönülebilir.
 if(document.querySelector('script[src$="src/app.js"]')){
   const don=document.createElement('a');
   don.className='ntDon';don.href='./tanitim.html';don.textContent='← TANITIM SAYFASI';
   don.onclick=()=>{try{sessionStorage.removeItem('nt.giris')}catch{}};
   box.append(don);
 }
 const firm=box.querySelector('#ntFirm'),user=box.querySelector('#ntUser'),field=box.querySelector('#ntPassword'),message=box.querySelector('output');
 box.querySelector('form').onsubmit=async e=>{
   e.preventDefault();
   const button=box.querySelector('form button');
   button.disabled=true;
   message.textContent='BAĞLANIYOR…';
   try{
     const name=loginName(user.value),code=loginName(firm.value);
     if(!/^[a-z0-9_]{3,30}$/.test(name)||!/^[a-z0-9]{3,20}$/.test(code))throw Error('login');
     await grant('password',{email:code+'.'+name+'@example.com',password:field.value});
     try{localStorage.setItem('nt.firma',code)}catch{}
     location.reload();
   }catch{
     message.textContent='GİRİŞ YAPILAMADI. KULLANICI ADINI, ŞİFREYİ VE BAĞLANTIYI KONTROL EDİN.';
     field.value='';button.disabled=false;field.focus();
   }
 };
 try{firm.value=localStorage.getItem('nt.firma')||''}catch{}
 (firm.value?user:firm).focus();
 return new Promise(()=>{});
}
const rpc=(islev,govde={})=>api('rpc/'+islev,'POST',govde);
function status(text,busy=false){
 const bar=document.querySelector('#ntBar');
 if(!bar)return;
 bar.classList.toggle('busy',busy);
 bar.querySelector('span').textContent=text;
}
async function signOut(){
 try{await fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(4000)})}catch{}
 exit();
}
const depo=await (async()=>{
 if(!get())return gate();
 try{
   return await depoBagla(rpc,(olay,mesaj)=>status(olay==='kaydediliyor'?'BULUTA KAYDEDİLİYOR…':olay==='kaydedildi'?'BULUTA KAYDEDİLDİ':mesaj,olay!=='kaydedildi'));
 }catch(e){
   if(e.message!=='uye_degil')return gate();
   // Program sahibi bir firmaya bağlı değildir; firmaları yönettiği ekranı görür.
   let sahip=false;
   try{sahip=await rpc('platformdayim')===true}catch{}
   if(sahip){
     platformEkrani({
       liste:()=>api('firmalar?select=id,kod,ad,paket,arac_siniri,durum,deneme_bitis&order=ad'),
       ac:k=>hesap({islem:'firma_ac',...k}),
       guncelle:(f,d)=>rpc('platform_firma_guncelle',{p_firma:f.id,p_durum:d.durum??null,p_paket:d.paket??null,p_arac_siniri:d.arac_siniri??null,p_deneme_bitis:d.deneme_bitis??null,p_ad:d.ad??null}),
       cikis:signOut,
       uyeler:()=>api('uyeler?select=kullanici_id,firma_id,kullanici_adi,ad_soyad,rol,etkin&order=ad_soyad'),
       ozet:()=>rpc('platform_ozet'),
       hareket:()=>rpc('platform_hareket'),
       odemeler:()=>api('platform_odemeler?select=id,firma_id,tarih,tutar,para,sure,notu&order=tarih.desc,olusturuldu.desc&limit=2000'),
       odemeEkle:k=>rpc('platform_odeme_ekle',{p_firma:k.firma_id,p_tarih:k.tarih,p_tutar:k.tutar,p_para:k.para,p_sure:k.sure,p_notu:k.notu||null}),
       odemeSil:id=>rpc('platform_odeme_sil',{p_id:id}),
       notlar:()=>api('platform_firma_notu?select=firma_id,yetkili,telefon,eposta,notu'),
       notYaz:(f,k)=>rpc('platform_firma_not_yaz',{p_firma:f.id,p_yetkili:k.yetkili,p_telefon:k.telefon,p_eposta:k.eposta,p_notu:k.notu}),
       sohbetler:()=>api('sohbet_kisi?select=zid,ad,telefon,eposta,firma,dil,asistan,arsiv,okunmamis,notu,son_metin,son_kim,olusturuldu,son&order=son.desc&limit=300'),
       mesajlar:zid=>api('sohbet_mesaj?select=id,kim,metin,t&zid=eq.'+encodeURIComponent(zid)+'&order=id&limit=1000'),
       yanit:(zid,metin)=>rpc('platform_sohbet_yanit',{p_zid:zid,p_metin:metin}),
       sohbetGuncelle:(zid,d)=>rpc('platform_sohbet_guncelle',{p_zid:zid,p_asistan:d.asistan??null,p_arsiv:d.arsiv??null,p_notu:d.notu??null,p_okundu:d.okundu??false}),
       sohbetSil:zid=>rpc('platform_sohbet_sil',{p_zid:zid}),
       asistanAyar:()=>rpc('asistan_ayar'),
       asistanAyarYaz:d=>rpc('platform_asistan_ayar_yaz',{p_acik:d.acik,p_ek_bilgi:d.ek_bilgi,p_karsilama:''}),
     });
     return new Promise(()=>{});
   }
   const box=document.createElement('div');
   box.id='ntLogin';
   box.innerHTML='<form><strong>GİRİŞ KAPALI</strong><h1>HESABINIZ ETKİN DEĞİL</h1><output role="status">BU HESAP BİR FİRMAYA BAĞLI DEĞİL YA DA KAPATILMIŞ. FİRMA YÖNETİCİNİZE BAŞVURUN.</output><button type="submit">ÇIKIŞ</button></form>';
   document.body.replaceChildren(box);
   box.querySelector('form').onsubmit=ev=>{ev.preventDefault();signOut()};
   return new Promise(()=>{});
 }
})();
export const space={firma:depo.durum.firma,uye:depo.durum.uye,yazilan:depo.durum.yazilan,okunan:depo.durum.okunan};
const bar=document.createElement('nav');
bar.id='ntBar';
bar.innerHTML='<b></b><i data-kur></i><span role="status">BULUT BAĞLI</span><a href="./">ANA SAYFA</a><a href="./mrn.html">T1 / T2</a><a href="./telefon.html">TELEFON</a><button data-cikis>ÇIKIŞ</button>';
document.body.prepend(bar);
// Günün Merkez Bankası kuru: formlarda hazır gelir, kullanıcı değiştirebilir.
bar.querySelector('[data-kur]').textContent=kurYazi(await kurAl(async()=>{
 const r=await fetch(url+'/functions/v1/kur',{headers:{apikey:key},signal:AbortSignal.timeout(4000),redirect:'error'});
 if(!r.ok)throw Error();
 return r.json();
},localStorage,sampleRates));
// Motorin fiyatları arka planda alınır; alınamazsa son alınan liste kullanılır.
try{yakitYukle(JSON.parse(localStorage.getItem('nt.yakit')))}catch{}
fetch(url+'/functions/v1/yakit',{headers:{apikey:key},signal:AbortSignal.timeout(20000),redirect:'error'}).then(r=>r.ok?r.json():Promise.reject()).then(v=>{if(yakitYukle(v))localStorage.setItem('nt.yakit',JSON.stringify(v))}).catch(()=>{});
bar.querySelector('b').textContent=space.firma.ad+' · '+space.uye.ad_soyad;
async function hesap(govde){
 const r=await fetch(url+'/functions/v1/hesap',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify(govde),signal:AbortSignal.timeout(18000),redirect:'error'});
 if(!r.ok)throw Error(r.status===409?'zaten_var':'hesap');
}
if(space.uye.rol==='yonetici'){
 const users=document.createElement('button');
 users.textContent='KULLANICILAR';
 users.onclick=()=>yonet({
   ben:space.uye.kullanici_adi,
   liste:()=>api('uyeler?select=kullanici_id,kullanici_adi,ad_soyad,rol,ekranlar,yazar,subeler,etkin&order=ad_soyad'),
   ekle:k=>hesap({islem:'uye_ekle',kullanici_adi:k.kullanici_adi,ad_soyad:k.ad_soyad,sifre:k.sifre,rol:k.rol,ekranlar:k.ekranlar,yazar:k.yazar}),
   guncelle:(u,k)=>rpc('uye_guncelle',{p_kullanici:u.kullanici_id,p_ad_soyad:k.ad_soyad,p_rol:k.rol,p_ekranlar:k.ekranlar,p_yazar:k.yazar,p_subeler:u.subeler??null,p_etkin:k.etkin}),
   sifre:(ad,sifre)=>hesap({islem:'sifre',kullanici_adi:ad,sifre}),
 });
 bar.append(users);
}
if(!space.firma.acik)status('FİRMA KAYDA KAPALI · YALNIZCA GÖRÜNTÜLEME',true);
{
 // Süre bitmeden 7 gün önce firma kullanıcılarına program içinde haber verilir.
 const uyari=sureUyari(space.firma,new Date().toISOString().slice(0,10));
 if(uyari){const u=document.createElement('p');u.id='ntSure';u.setAttribute('role','status');u.textContent=uyari;bar.after(u)}
}
bar.querySelector('[data-cikis]').onclick=async()=>{
 if(depo.bekleyen&&!depo.durdu)return;
 if(depo.durdu&&!confirm('KAYDEDİLEMEYEN DEĞİŞİKLİKLER VAR. ÇIKIŞ YAPILSIN MI?'))return;
 signOut();
};
addEventListener('beforeunload',event=>{if(depo.bekleyen&&!depo.durdu){event.preventDefault();event.returnValue=''}});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
const main='nakliye.preview.v1';
// Menü yalnızca yetkili ekranları gösterir. Asıl koruma sunucudadır; bu yalnızca görünümü sadeleştirir.
globalThis.ntYetki={rol:space.uye.rol,ekranlar:space.uye.ekranlar??[]};
globalThis.ntAd=space.uye.ad_soyad;
// Müşteri izleme bağlantısı: seferlerde kayıt girebilen kullanıcı üretir ve kapatır.
if(space.yazilan.includes('ana/trips'))globalThis.ntIzleme={
 olustur:async sefer=>izleAdres(location.href,await rpc('izleme_olustur',{p_sefer:sefer})),
 kapat:sefer=>rpc('izleme_iptal',{p_sefer:sefer}),
};
export const storage={
 getItem(k){if(k==='nakliye.driver.practice.1')return sessionStorage.getItem('nt.driver.preview');return depo.oku(k)},
 setItem(k,v){
   if(k==='nakliye.preview.company')return;
   if(k==='nakliye.driver.practice.1'){sessionStorage.setItem('nt.driver.preview',v);return}
   if(!k.startsWith(main)||k.startsWith(main+'.demo-b'))throw Error('KAYIT ALANI GEÇERSİZ.');
   depo.yaz(k,v);
 }
};
export async function phoneRecord(number,kind,enabled,create=false){
 const k=main+'.mrn';
 const rows=JSON.parse(depo.oku(k)||'[]');
 const existing=rows.find(x=>x.number===number);
 if(create&&existing||existing?.archived||existing?.proof)throw Error('record');
 if(existing)existing.auto=enabled;
 else rows.push({number,kind,trip:'general',events:[],auto:enabled});
 storage.setItem(k,JSON.stringify(rows));
 await depo.bitir();
 if(depo.durdu)throw Error('conflict');
}
// Otomatik T1/T2 takibi: listeyi sunucu gümrük kayıtlarından kendisi kurar; burada yalnızca durum okunur.
// Firma kimliği, bildirim anahtarı ve okudum işareti sunucudan gelir.
export async function cloudSession(){
 const d=await rpc('takip_durum');
 return {url,key,pushKey:d.anahtar,accessToken:token,branches:[{company:d.firma,branch:d.firma,label:'MERKEZ',edit:d.duzenler===true}]};
}
export async function background(firm,action,ack){
 await depo.bitir();
 if(depo.durdu)throw Error();
 const d=await rpc('takip_durum',{p_okundu:ack??null});
 const [docs,changes]=await Promise.all([
   api('nt_watch?select=id,mrn,kind,active,checked,result,events'),
   api('nt_changes?select=id,doc,movement&id=gt.'+Number(d.okundu)+'&order=id.desc&limit=150')]);
 if(!d.son_basari||Date.now()-Date.parse(d.son_basari)>300000)throw Error('heartbeat');
 return {items:docs.filter(x=>x.active).map(x=>({number:x.mrn,checked:Date.parse(x.checked)||0,status:x.result,history:x.events})),
 notes:changes.flatMap(n=>{const x=docs.find(y=>y.id===n.doc);return x?[{id:n.id,number:x.mrn,kind:x.kind,...n.movement}]:[]})};
}
