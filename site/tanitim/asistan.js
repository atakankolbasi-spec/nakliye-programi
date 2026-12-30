// Tanıtım sayfasındaki iletişim asistanı: sağ alttaki düğme ve sohbet penceresi.
// Cevabı /api/asistan üretir; sohbet veritabanına yazılır, program sahibi panelden okur ve yanıtlar.
// Veritabanı adımı kurulmamışsa asistan yine cevap verir; yalnızca kayıt tutulmaz.
const TR=(navigator.language||'tr').toLowerCase().startsWith('tr');
const dil=((navigator.language||'tr').slice(0,2).toLowerCase().match(/^[a-z]{2}$/)||['tr'])[0];
const Y=TR?{ac:'ASİSTAN',baslik:'TRUCK OPERATION ASİSTANI',alt:'YAPAY ZEKÂ · YETKİLİMİZ DE BU SOHBETİ OKUR',kapat:'KAPAT',yaz:'MESAJINIZI YAZIN',gonder:'GÖNDER',
  selam:'MERHABA 👋 TRUCK OPERATION HAKKINDA SORULARINIZI CEVAPLAYABİLİRİM. FİYATLARI, ÖZELLİKLERİ SORABİLİR YA DA SİZİ ARAMAMIZ İÇİN BİLGİ BIRAKABİLİRSİNİZ.',
  hizli:['FİYATLAR NEDİR?','NELER YAPIYOR?','DENEMEK İSTİYORUM','BENİ ARAYIN'],siz:'SİZ',asistan:'ASİSTAN',yetkili:'YETKİLİ',yaziyor:'YAZIYOR…',
  form:'SİZİ ARAYALIM',ad:'ADINIZ SOYADINIZ',tel:'TELEFONUNUZ',firma:'FİRMANIZ (İSTEĞE BAĞLI)',birak:'BİLGİLERİMİ GÖNDER',tamam:'TEŞEKKÜRLER ✅ BİLGİLERİNİZ ULAŞTI. EN KISA SÜREDE SİZİ ARAYACAĞIZ.',
  formHata:'ADINIZI VE GEÇERLİ BİR TELEFON NUMARASI YAZIN.',kayitHata:'BİLGİLERİNİZ ŞU AN KAYDEDİLEMEDİ. LÜTFEN BİRAZ SONRA TEKRAR DENEYİN.',hata:'ŞU AN CEVAP VEREMİYORUM. LÜTFEN BİRAZ SONRA TEKRAR DENEYİN.',
  cok:'ÇOK FAZLA MESAJ GÖNDERİLDİ. LÜTFEN BİRAZ SONRA TEKRAR DENEYİN.',iletildi:'MESAJINIZ YETKİLİMİZE İLETİLDİ. CEVABI BURADA GÖRECEKSİNİZ.',kapali:'ASİSTAN ŞU AN KAPALI. BİLGİLERİNİZİ BIRAKIN, SİZİ ARAYALIM.',fiyat:'PAKETLER',fiyatNot:'BÜTÜN PAKETLERDE TÜM ÖZELLİKLER AÇIKTIR.',yeni:'YENİ MESAJ'}
 :{ac:'ASSISTANT',baslik:'TRUCK OPERATION ASSISTANT',alt:'AI · OUR TEAM ALSO READS THIS CHAT',kapat:'CLOSE',yaz:'TYPE YOUR MESSAGE',gonder:'SEND',
  selam:'HELLO 👋 I CAN ANSWER YOUR QUESTIONS ABOUT TRUCK OPERATION. ASK ABOUT PRICES AND FEATURES, OR LEAVE YOUR DETAILS SO WE CAN CALL YOU.',
  hizli:['WHAT ARE THE PRICES?','WHAT DOES IT DO?','I WANT TO TRY IT','CALL ME'],siz:'YOU',asistan:'ASSISTANT',yetkili:'SUPPORT',yaziyor:'TYPING…',
  form:'WE WILL CALL YOU',ad:'YOUR NAME',tel:'YOUR PHONE',firma:'YOUR COMPANY (OPTIONAL)',birak:'SEND MY DETAILS',tamam:'THANK YOU ✅ WE RECEIVED YOUR DETAILS AND WILL CALL YOU SOON.',
  formHata:'ENTER YOUR NAME AND A VALID PHONE NUMBER.',kayitHata:'YOUR DETAILS COULD NOT BE SAVED RIGHT NOW. PLEASE TRY AGAIN LATER.',hata:'I CANNOT ANSWER RIGHT NOW. PLEASE TRY AGAIN LATER.',
  cok:'TOO MANY MESSAGES. PLEASE TRY AGAIN LATER.',iletildi:'YOUR MESSAGE WAS SENT TO OUR TEAM. YOU WILL SEE THE REPLY HERE.',kapali:'THE ASSISTANT IS OFF RIGHT NOW. LEAVE YOUR DETAILS AND WE WILL CALL YOU.',fiyat:'PACKAGES',fiyatNot:'EVERY PACKAGE INCLUDES ALL FEATURES.',yeni:'NEW MESSAGE'};
const FIYATLAR=TR?[['1 AYLIK','50 €'],['6 AYLIK','250 €'],['12 AYLIK','500 €'],['SINIRSIZ KULLANIM','3.000 €']]:[['1 MONTH','50 €'],['6 MONTHS','250 €'],['12 MONTHS','500 €'],['UNLIMITED USE','3,000 €']];

const depo={
 oku(k,v){try{return JSON.parse(localStorage.getItem(k))??v}catch{return v}},
 yaz(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}},
};
let zid=depo.oku('to.sohbet.zid',null);
if(!/^[0-9a-f-]{36}$/.test(zid||'')){zid=crypto.randomUUID();depo.yaz('to.sohbet.zid',zid)}
let gecmis=depo.oku('to.sohbet.gecmis',[]);
if(!Array.isArray(gecmis))gecmis=[];
let sonId=Number(depo.oku('to.sohbet.son',0))||0,asistanAcik=true,mesgul=false,acik=false,okunmamis=0,kuruldu=false,baglanti;

async function rpc(ad,govde){
 baglanti??=import('../src/nt-public.js');
 const {url,key}=await baglanti;
 const r=await fetch(url+'/rest/v1/rpc/'+ad,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(govde),signal:AbortSignal.timeout(8000),redirect:'error'});
 if(!r.ok){const t=await r.text().catch(()=>'');throw Error(r.status+(t.includes('cok_fazla')?':cok':''))}
 return r.status===204?null:r.json();
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

const kok=document.createElement('div');
kok.id='toAsistan';kok.lang=TR?'tr':'en';
kok.innerHTML=`<style>
#toAsistan{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:70;font:700 14px/1.5 Manrope,Arial,sans-serif;text-transform:uppercase;letter-spacing:.3px;color:#f4f1ea}
#toAsistan *{box-sizing:border-box}
#toAsistan [hidden]{display:none!important}
#toAsistan button{font:inherit;text-transform:inherit;letter-spacing:inherit;cursor:pointer}
#toAsistan .ac{display:flex;align-items:center;gap:10px;border:1px solid #ffe4ad;border-radius:999px;padding:13px 20px 13px 15px;background:linear-gradient(115deg,#ffe4b2,#e9af59);color:#1d1306;font-weight:800;box-shadow:0 12px 40px #000a,0 0 0 0 #e9b86a66;animation:toNabiz 3.2s infinite}
#toAsistan .ac svg{width:22px;height:22px;flex:none}
#toAsistan .ac b{display:none;min-width:22px;height:22px;border-radius:999px;background:#b3261e;color:#fff;font-size:12px;line-height:22px;text-align:center;padding:0 6px}
#toAsistan .ac.var b{display:block}
#toAsistan .pencere{position:absolute;right:0;bottom:0;width:min(400px,calc(100vw - 24px));height:min(620px,calc(100dvh - 32px));display:none;flex-direction:column;background:linear-gradient(160deg,#17181c,#0b0c0e 70%);border:1px solid #775934;border-radius:20px;box-shadow:0 24px 80px #000c;overflow:hidden}
#toAsistan.acik .pencere{display:flex;animation:toGir .28s cubic-bezier(.2,.8,.2,1)}
#toAsistan.acik .ac{display:none}
#toAsistan .bas{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #3a2f1c;background:linear-gradient(110deg,#0b0b0d,#1c160c)}
#toAsistan .bas img{width:44px;height:auto;flex:none;mix-blend-mode:screen}
#toAsistan .bas div{flex:1;min-width:0}
#toAsistan .bas strong{display:block;font-size:14px;letter-spacing:1.4px;color:#f8dfae}
#toAsistan .bas small{display:block;font-size:10px;color:#a8a195;letter-spacing:.6px}
#toAsistan .bas button{border:1px solid #775934;border-radius:10px;background:none;color:#f8dfae;font-size:11px;padding:8px 10px;min-height:38px}
#toAsistan .akis{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;overscroll-behavior:contain}
#toAsistan .m{max-width:86%;padding:10px 13px;border-radius:14px;font-size:13px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}
#toAsistan .m small{display:block;font-size:9.5px;letter-spacing:1px;margin-bottom:3px;opacity:.75}
#toAsistan .m.m_{align-self:flex-end;background:linear-gradient(115deg,#ffe4b2,#e9af59);color:#1d1306;border-bottom-right-radius:4px}
#toAsistan .m.a_,#toAsistan .m.y_{align-self:flex-start;background:#1d1f24;border:1px solid #33363d;border-bottom-left-radius:4px}
#toAsistan .m.y_{border-color:#7fe0b066}
#toAsistan .m.y_ small{color:#7fe0b0}
#toAsistan .m.a_ small{color:#f8dfae}
#toAsistan .m.m_ small{color:#3a2708;opacity:1}
#toAsistan .m.s_{align-self:center;background:none;color:#a8a195;font-size:11px;text-align:center;max-width:100%}
#toAsistan .kart{align-self:stretch;border:1px solid #775934;border-radius:14px;padding:12px 14px;background:#141518}
#toAsistan .kart strong{display:block;color:#f8dfae;font-size:12px;letter-spacing:1.4px;margin-bottom:6px}
#toAsistan .kart p{display:flex;justify-content:space-between;gap:12px;margin:0;padding:7px 0;border-top:1px solid #2a2c31;font-size:13px}
#toAsistan .kart p b{color:#fff}
#toAsistan .kart em{display:block;font-style:normal;font-size:10.5px;color:#a8a195;margin-top:6px}
#toAsistan form.iletisim{align-self:stretch;display:grid;gap:8px;border:1px solid #775934;border-radius:14px;padding:12px 14px;background:#141518}
#toAsistan form.iletisim strong{color:#f8dfae;font-size:12px;letter-spacing:1.4px}
#toAsistan input{font:700 16px Manrope,Arial,sans-serif;width:100%;min-height:46px;border:1px solid #4a4d55;border-radius:10px;background:#0a0b0d;color:#fff;padding:10px 12px;text-transform:none}
#toAsistan input::placeholder{color:#8b8d93;text-transform:uppercase;font-size:12px;letter-spacing:.5px}
#toAsistan input:focus-visible,#toAsistan button:focus-visible{outline:2px solid #ffda93;outline-offset:2px}
#toAsistan form.iletisim button,#toAsistan .yaz button{border:0;border-radius:10px;background:linear-gradient(115deg,#ffe4b2,#e9af59);color:#1d1306;font-weight:800;min-height:46px;padding:0 16px}
#toAsistan form.iletisim output{font-size:11px;color:#ffb39c;min-height:0}
#toAsistan .hizli{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 10px}
#toAsistan .hizli button{border:1px solid #775934;border-radius:999px;background:none;color:#f8dfae;font-size:11px;padding:8px 12px;min-height:36px}
#toAsistan .hizli button:hover{background:#e9b86a22}
#toAsistan .yaz{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #3a2f1c;background:#0b0c0e}
#toAsistan button:disabled{opacity:.5;cursor:default}
@keyframes toNabiz{0%,100%{box-shadow:0 12px 40px #000a,0 0 0 0 #e9b86a66}50%{box-shadow:0 12px 40px #000a,0 0 0 12px #e9b86a00}}
@keyframes toGir{from{opacity:0;transform:translateY(14px) scale(.98)}}
@media(max-width:520px){#toAsistan.acik{inset:0;right:0;bottom:0}#toAsistan.acik .pencere{position:fixed;inset:0;width:auto;height:auto;border-radius:0;border:0}#toAsistan .ac span{display:none}#toAsistan .ac{padding:14px}}
@media(prefers-reduced-motion:reduce){#toAsistan .ac,#toAsistan.acik .pencere{animation:none}}
</style>
<button class="ac" type="button" aria-haspopup="dialog" aria-label="${Y.ac}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg><span>${Y.ac}</span><b aria-label="${Y.yeni}"></b></button>
<section class="pencere" role="dialog" aria-label="${Y.baslik}">
<div class="bas"><img src="./tanitim/amblem.webp" alt=""><div><strong>${Y.baslik}</strong><small>${Y.alt}</small></div><button type="button" data-kapat>${Y.kapat}</button></div>
<div class="akis" role="log" aria-live="polite"></div>
<div class="hizli"></div>
<form class="yaz"><input name="metin" maxlength="1000" autocomplete="off" placeholder="${Y.yaz}" aria-label="${Y.yaz}"><button type="submit">${Y.gonder}</button></form>
</section>`;
document.body.append(kok);
const $=s=>kok.querySelector(s),akis=$('.akis'),ac=$('.ac'),giris=$('.yaz input'),gonderBtn=$('.yaz button');
const asagi=()=>{akis.scrollTop=akis.scrollHeight};

function balon(kim,metin){
 const d=document.createElement('div');
 d.className='m '+kim+'_';
 d.innerHTML=(kim==='s'?'':'<small>'+(kim==='m'?Y.siz:kim==='y'?Y.yetkili:Y.asistan)+'</small>')+esc(metin);
 akis.append(d);asagi();
 return d;
}
function fiyatKarti(){
 const d=document.createElement('div');
 d.className='kart';
 d.innerHTML='<strong>'+Y.fiyat+'</strong>'+FIYATLAR.map(([a,f])=>'<p><span>'+a+'</span><b>'+f+'</b></p>').join('')+'<em>'+Y.fiyatNot+'</em>';
 akis.append(d);asagi();
}
function iletisimFormu(){
 if(akis.querySelector('form.iletisim'))return asagi();
 const f=document.createElement('form');
 f.className='iletisim';f.noValidate=true;
 f.innerHTML='<strong>'+Y.form+'</strong><input name="ad" maxlength="120" autocomplete="name" placeholder="'+Y.ad+'" aria-label="'+Y.ad+'"><input name="telefon" type="tel" maxlength="40" autocomplete="tel" inputmode="tel" placeholder="'+Y.tel+'" aria-label="'+Y.tel+'"><input name="firma" maxlength="160" autocomplete="organization" placeholder="'+Y.firma+'" aria-label="'+Y.firma+'"><output role="alert"></output><button type="submit">'+Y.birak+'</button>';
 akis.append(f);asagi();
 f.oninput=()=>{f.querySelector('output').textContent=''};
 f.onsubmit=async e=>{
   e.preventDefault();
   const v=new FormData(f),ad=String(v.get('ad')).trim(),telefon=String(v.get('telefon')).trim(),out=f.querySelector('output'),btn=f.querySelector('button');
   if(ad.length<2||!/^[0-9+() -]{7,40}$/.test(telefon)||telefon.replace(/\D/g,'').length<7){out.textContent=Y.formHata;return}
   btn.disabled=true;out.textContent='';
   try{
     await rpc('sohbet_iletisim',{p_zid:zid,p_ad:ad,p_telefon:telefon,p_eposta:null,p_firma:String(v.get('firma')).trim()||null});
     f.remove();ekle('s',Y.tamam);
   }catch{out.textContent=Y.kayitHata;btn.disabled=false}
 };
}
// Mesajı ekrana ve tarayıcıdaki geçmişe ekler.
function ekle(kim,metin,ek={}){
 gecmis.push({kim,metin,...ek});gecmis=gecmis.slice(-60);depo.yaz('to.sohbet.gecmis',gecmis);
 if(kuruldu){balon(kim,metin);if(ek.kart==='fiyat')fiyatKarti()}
 if(!acik&&kim!=='m'&&kim!=='s'){okunmamis+=1;rozet()}
}
function rozet(){ac.classList.toggle('var',okunmamis>0);ac.querySelector('b').textContent=okunmamis||''}
async function kaydet(kim,metin){
 try{
   const r=await rpc('sohbet_yaz',{p_zid:zid,p_kim:kim,p_metin:metin,p_dil:dil});
   if(r&&typeof r.id==='number'){sonId=Math.max(sonId,r.id);depo.yaz('to.sohbet.son',sonId);asistanAcik=r.asistan!==false}
   return true;
 }catch(e){return e.message.endsWith(':cok')?'cok':false}
}
async function gonder(metin){
 metin=metin.trim().slice(0,1000);
 if(!metin||mesgul)return;
 mesgul=true;gonderBtn.disabled=true;giris.value='';$('.hizli').hidden=true;
 ekle('m',metin);
 const kayit=await kaydet('m',metin);
 if(kayit==='cok'){ekle('s',Y.cok)}
 else if(!asistanAcik){if(!gecmis.some(m=>m.metin===Y.iletildi))ekle('s',Y.iletildi)}
 else{
   const bekle=balon('a',Y.yaziyor);
   try{
     const r=await fetch('./api/asistan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dil,mesajlar:gecmis.filter(m=>m.kim!=='s').slice(-12).map(({kim,metin})=>({kim,metin}))}),signal:AbortSignal.timeout(30000)});
     bekle.remove();
     if(r.status===429)ekle('s',Y.cok);
     else if(!r.ok)throw Error();
     else{
       const c=await r.json();
       if(c.kapali){ekle('s',Y.kapali);iletisimFormu()}
       else{ekle('a',c.metin,c.kart?{kart:c.kart}:{});kaydet('a',c.metin);if(c.insan)iletisimFormu()}
     }
   }catch{bekle.remove();ekle('s',Y.hata);iletisimFormu()}
 }
 mesgul=false;gonderBtn.disabled=false;
 if(acik)giris.focus({preventScroll:true});
}
// Program sahibinin yanıtlarını alır. Veritabanı adımı kurulmamışsa sessizce vazgeçer.
let yoklamaDur=false;
async function yokla(){
 if(yoklamaDur||mesgul||document.hidden||!gecmis.some(m=>m.kim==='m'))return;
 try{
   const r=await rpc('sohbet_oku',{p_zid:zid,p_sonra:sonId});
   asistanAcik=r.asistan!==false;
   for(const m of r.mesajlar){
     sonId=Math.max(sonId,m.id);
     if(m.kim==='y')ekle('y',m.metin);
   }
   depo.yaz('to.sohbet.son',sonId);
 }catch(e){if(e.message.startsWith('404'))yoklamaDur=true}
}
function ac_(){
 acik=true;okunmamis=0;rozet();kok.classList.add('acik');
 if(!kuruldu){
   kuruldu=true;
   balon('a',Y.selam);
   for(const m of gecmis){balon(m.kim,m.metin);if(m.kart==='fiyat')fiyatKarti()}
   $('.hizli').innerHTML=Y.hizli.map(h=>'<button type="button">'+h+'</button>').join('');
   $('.hizli').hidden=gecmis.length>0;
   kok.querySelectorAll('.hizli button').forEach(b=>b.onclick=()=>gonder(b.textContent));
 }
 asagi();giris.focus({preventScroll:true});yokla();
}
function kapat(){acik=false;kok.classList.remove('acik');ac.focus({preventScroll:true})}
ac.onclick=ac_;
$('[data-kapat]').onclick=kapat;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&acik)kapat()});
$('.yaz').onsubmit=e=>{e.preventDefault();gonder(giris.value)};
setInterval(yokla,9000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)yokla()});
