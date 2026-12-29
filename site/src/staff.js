const pages={overview:'GENEL SAYILAR',orders:'SİPARİŞLER',trips:'SEFERLER',fleet:'FİLO',drivers:'SÜRÜCÜLER',customers:'MÜŞTERİLER',carriers:'TAŞIYICILAR',branches:'ŞUBELER',loading:'PALET LİSTESİ',agenda:'SİPARİŞ TAKVİMİ',map:'ADRESLER',mrn:'T1 / T2',finance:'FİNANS',reports:'SEFER DURUM RAPORU'};
const labels={orders:'SİPARİŞ',vehicles:'ARAÇ',trips:'SEFER',branch:'ŞUBE',code:'NUMARA',origin:'ÇIKIŞ',destination:'VARIŞ',weight:'AĞIRLIK',delivery:'TESLİM',date:'TARİH',owner:'İŞİ ALAN',executor:'TAŞIYAN',status:'DURUM',plate:'PLAKA',trailer:'DORSE',capacity:'KAPASİTE',inspection:'MUAYENE',insurance:'SİGORTA',name:'AD',city:'ŞEHİR',kind:'TÜR',licence:'EHLİYET',expiry:'BİTİŞ',healthExpiry:'SAĞLIK RAPORU',terms:'VADE',mrn:'MRN',result:'SONUÇ',checked:'KONTROL',active:'AKTİF',amount:'TUTAR',currency:'PARA BİRİMİ',cost:'MALİYET',paid:'TAHSİLAT',due:'VADE',category:'KATEGORİ',site:'TESİS',address:'ADRES',postal:'POSTA KODU',country:'ÜLKE',gate:'KAPI',dock:'RAMPA',hours:'SAAT',pallets:'PALET',count:'ADET'};
export const loginName=s=>s.trim().toLowerCase().replaceAll('i\u0307','i');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const css=`<style>
#team{color-scheme:dark;box-sizing:border-box;background:linear-gradient(135deg,#191b20,#090b0f 70%);color:#fff;font:700 16px/1.45 Manrope,Arial,sans-serif;letter-spacing:0;text-align:left;text-transform:uppercase;padding:clamp(16px,3vw,38px);overflow:auto;overflow-wrap:anywhere}
dialog#team{width:min(94vw,940px);max-height:92dvh;margin:auto;border:1px solid #9e8051;border-radius:20px;position:fixed;inset:0}
dialog#team::backdrop{background:#000b}
main#team{position:fixed;inset:0;z-index:9999999}
#team *{box-sizing:border-box;min-width:0}
#team header,#team nav,#team article{display:flex;position:static;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:15px 0;height:auto}
#team nav{justify-content:flex-start}
#team article{border-bottom:1px solid #393839}
#team h1{font:900 clamp(23px,4vw,33px)/1.15 Manrope,Arial;color:#fff;margin:8px 0}
#team small,#team output{font-size:14px;color:#fcd598;display:block;margin:7px 0}
#team button,#team input{font:800 16px Manrope,Arial;border:1px solid #9e8051;border-radius:10px;color:white;background:#14171c;padding:13px;min-height:46px;text-transform:none;cursor:pointer;width:auto}
#team input:not([type=checkbox]){display:block;width:100%;cursor:text;margin:6px 0}
#team button.selected,#team button[type=submit]{background:linear-gradient(120deg,#ffe7b1,#e8aa59);color:#16100b}
#team :focus-visible{outline:3px solid #fff;outline-offset:3px}
#team section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:10px;margin:16px 0}
#team label,#team .card{background:#202228;border:1px solid #413d36;border-radius:12px;padding:12px;display:block}
#team label:has(input:checked){border-color:#ffcf87;color:#ffda9d}
#team input[type=checkbox]{accent-color:#ffc679;vertical-align:middle;min-height:0;width:21px;height:21px;margin:0 8px 0 0}
#team .card div{padding:6px 0;border-bottom:1px solid #ffffff19}
</style>`;
export function manage(call){
 const box=document.createElement('dialog');
 box.id='team';box.setAttribute('aria-label','ÇALIŞAN YETKİLERİ');
 document.body.append(box);box.onclose=()=>box.remove();box.showModal();
 const frame=title=>{
   box.innerHTML=css+'<header><div><small>YÖNETİM　 /　 ERİŞİM</small><h1>'+title+'</h1></div><button>KAPAT</button></header><output role="status"></output>';
   box.querySelector('button').onclick=()=>box.close();
 };
 async function list(msg=''){
   frame('KULLANICILAR');
   const status=box.querySelector('output');status.textContent='YÜKLENİYOR…';
   try{
     const users=await call({action:'list'});
     status.textContent=msg;
     box.insertAdjacentHTML('beforeend','<button class="selected">+ ÇALIŞAN EKLE</button><article>ADMIN <small>YÖNETİCİ · TÜM EKRANLAR</small></article>'+users.map(u=>'<article><div>'+esc(u.username)+'<small>'+(u.enabled?u.screens.map(k=>pages[k]).join(' · '):'HESAP KAPALI')+'</small></div><button>DÜZENLE</button></article>').join(''));
     box.querySelector('.selected').onclick=()=>form();
     box.querySelectorAll('article button').forEach((b,i)=>b.onclick=()=>form(users[i]));
   }catch{status.textContent='KULLANICILAR ALINAMADI. TEKRAR DENEYİN.'}
 }
 function form(u){
   frame(u?'YETKİLERİ DÜZENLE':'ÇALIŞAN EKLE');
   box.insertAdjacentHTML('beforeend','<form method="post"><section><label>KULLANICI ADI<input name="username" required maxlength="32" autocomplete="off" autocapitalize="none" '+(u?'readonly value="'+esc(u.username)+'"':'')+'><small>3–32 KARAKTER · İNGİLİZCE HARFLE BAŞLAYIN</small></label><label>'+(u?'YENİ ŞİFRE · İSTEĞE BAĞLI':'ŞİFRE')+'<input name="password" type="password" minlength="12" maxlength="72" autocomplete="new-password" '+(u?'':'required')+'><small>EN AZ 12 KARAKTER</small></label></section><label><input type="checkbox" name="enabled" '+(!u||u.enabled?'checked':'')+'>HESAP AKTİF</label><small>GÖREBİLECEĞİ EKRANLAR · TÜM ŞUBELER · SADECE OKUMA</small><section>'+Object.entries(pages).map(([k,v])=>'<label><input type="checkbox" name="screens" value="'+k+'" '+(u?.screens.includes(k)?'checked':'')+'>'+v+'</label>').join('')+'</section><output role="alert"></output><nav><button type="submit">KAYDET</button><button type="button">VAZGEÇ</button></nav></form>');
   const f=box.querySelector('form'),out=f.querySelector('output');
   f.querySelector('[type=button]').onclick=()=>list();
   f.onsubmit=async e=>{
     e.preventDefault();
     const d=new FormData(f),username=loginName(d.get('username')),screens=d.getAll('screens'),enabled=d.has('enabled'),password=d.get('password');
     if(!/^[a-z][a-z0-9._-]{2,31}$/.test(username)||username==='admin'){out.textContent='FARKLI BİR KULLANICI ADI YAZIN.';return}
     if(enabled&&!screens.length){out.textContent='EN AZ BİR EKRAN SEÇİN.';return}
     if(password&&(password.trim().length<12||new TextEncoder().encode(password).length>72)){out.textContent='ŞİFRE UZUNLUĞUNU KONTROL EDİN.';return}
     const btn=f.querySelector('[type=submit]');btn.disabled=true;out.textContent='KAYDEDİLİYOR…';
     try{await call({action:u?'edit':'create',username,password,screens,enabled});f.reset();await list('KAYDEDİLDİ · '+username.toUpperCase())}
     catch{out.textContent='KAYDEDİLEMEDİ. KULLANICI ADINI VE BAĞLANTIYI KONTROL EDİN.';btn.disabled=false}
   };
   box.scrollTop=0;
 }
 list();
}
export async function employee(call,logout){
 const box=document.createElement('main');box.id='team';document.body.replaceChildren(box);
 let n=0;
 async function open(){
   const seq=++n;
   box.innerHTML='YÜKLENİYOR…';
   try{
     const profile=await call({action:'read'});
     const page=profile.screens.includes(location.hash.slice(1))?location.hash.slice(1):profile.screens[0];
     if(!page)throw Error();
     const {screens,username,rows}=await call({action:'read',page});
     if(n!==seq)return;
     history.replaceState(null,'','/#'+page);
     box.innerHTML=css+'<header><div><small>TIRRANDEVU　 /　 '+esc(username)+'　 ·　 SADECE OKUMA</small><h1>'+pages[page]+'</h1></div><button>ÇIKIŞ</button></header><nav>'+screens.map(s=>'<button data-id="'+s+'" class="'+(s===page?'selected':'')+'">'+pages[s]+'</button>').join('')+'</nav><input type="search" aria-label="ARA" placeholder="KAYITLARDA ARA"><output aria-live="polite"></output><section></section>';
     box.querySelector('header button').onclick=logout;
     box.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{location.hash=b.dataset.id});
     const input=box.querySelector('input');
     input.oninput=()=>{
       const found=rows.filter(r=>Object.values(r).join(' ').toLocaleUpperCase('tr').includes(input.value.toLocaleUpperCase('tr')));
       box.querySelector('output').textContent=found.length+' KAYIT';
       box.querySelector('section').innerHTML=found.map(r=>'<div class="card">'+Object.entries(r).map(([k,v])=>'<div><small>'+esc(labels[k]||k)+'</small>'+esc(v===true?'EVET':v===false?'HAYIR':v??'—')+'</div>').join('')+'</div>').join('');
     };input.oninput();
   }catch{if(seq===n)logout()}
 }
 addEventListener('hashchange',open);
 addEventListener('pageshow',e=>{if(e.persisted)open()});
 await open();
 setInterval(async()=>{try{const u=await call({action:'read'});if(!u.screens.includes(location.hash.slice(1))||u.screens.join()!==[...box.querySelectorAll('nav button')].map(b=>b.dataset.id).join())open()}catch{logout()}},30000);
 return new Promise(()=>{});
}
