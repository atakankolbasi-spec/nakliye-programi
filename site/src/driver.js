import {storage as localStorage} from './bridge.js';
import {example,change} from './driver-state.js';
import {EXPENSE_TYPES} from './records.js';
import {icon} from './icons.js';
import {companyKey,assignments,dispatch} from './dispatch.js';
import {fieldViews} from './field-view.js';
import {seed} from './data.js';
const params=new URLSearchParams(location.search);
const company=params.get('firma'),driverId=params.get('surucu');
const linked=params.has('firma')||params.has('surucu');
let key='nakliye.driver.practice.1',workspace,unread=false;
const inbox=()=>current()?.trips[0].messages?.length??0;
function readWorkspace(json){
  const data=json===null?seed(company):JSON.parse(json);
  if(data.version!==1||data.companyId!==company)throw Error('FİRMA UYUŞMADI.');
  book=assignments(data,driverId);
  workspace=data;raw=json;
}
const main=document.querySelector('main'),dialog=document.querySelector('dialog'),nav=document.querySelector('nav');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const art=n=>`<i class="art ${n}" aria-hidden="true"></i>`;
const btn=(a,label,cls='')=>`<button class="${cls}" data-act="${a}">${label}</button>`;
const price=(amount,currency)=>new Intl.NumberFormat('tr-TR',{style:'currency',currency}).format(amount);
const date=at=>new Date(at).toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
let tab='trip',book,raw,locked=false;
function notice(message){
  const n=document.querySelector('#notice');
  n.textContent=message;clearTimeout(notice.timer);
  notice.timer=setTimeout(()=>n.textContent='',4400);
}
try{
  if(linked){
    key=companyKey(company);
    readWorkspace(localStorage.getItem(key));
    document.querySelector('header a').href=location.href;
    document.querySelector('#phone').classList.add('linked');
  }else{
  raw=localStorage.getItem(key);
  book=raw?JSON.parse(raw):[example()];
  if(!book.length || !book[0]?.trips?.[0])throw Error();
  }
}catch{book=linked?[]:[example()];locked=true;}
const current=()=>book[0];
function save(action,value){
  if(linked){
    if(locked||localStorage.getItem(key)!==raw)throw Error('SEFER DEĞİŞTİ. SAYFAYI YENİLEYİN.');
    const next=dispatch(workspace,driverId,current().trips[0].id,action,value);
    const json=JSON.stringify(next);
    localStorage.setItem(key,json);
    readWorkspace(json);
    dialog.close();render();
    return;
  }
  const updated=action==='again' && current().phase==='done'
    ?[example(1048+book.length),...book]:[change(current(),action,value),...book.slice(1)];
  if(locked || localStorage.getItem(key)!==raw)throw Error('KAYIT DEĞİŞTİ VEYA OKUNAMADI. SAYFAYI YENİLEYİN.');
  const json=JSON.stringify(updated);
  localStorage.setItem(key,json);
  raw=json;book=updated;
  dialog.close();
  if(action==='again') tab='trip';
  render();
}
function scene(kind,content=''){
  return `<div class="scene ${kind}">${content}</div>`;
}
function heading(title,s){
  return `<div class="heading"><h1 tabindex="-1">${title}</h1><b>${esc(s.trips[0].code)}</b></div>`;
}
function clock(){
  const el=document.querySelector('#timer');
  if(!el)return;
  const sec=Math.max(0,Math.floor((Date.now()-current().breaks.at(-1).start)/1000));
  el.textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
}
setInterval(clock,1000);
function trip(s){
  if(s.phase==='ready')return heading('SEFERİM',s)+scene('truck')+`
    <section class="glass"><h2>İSTANBUL → BERLİN</h2>
    <div class="split"><b>${art('semi')}34 NKS 248</b><b>${art('cargo')}18 TON</b></div>
    <p>${icon('pin')} KONUM PAYLAŞIMI KAPALI</p></section>
    ${btn('start','▶ &nbsp; SEFERİ BAŞLAT','gold')}`;
  if(['road','pause'].includes(s.phase)){
    const paused=s.phase==='pause';
    return heading(paused?'MOLADA':'YOLDA',s)+scene('map',`
      <span>BERLİN</span><span>SOFYA</span><span>İSTANBUL</span>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" d="M71 80 Q65 66 48 60 C28 49 48 44 30 37 Q16 34 16 29"/></svg>`)+`
      <section class="glass"><p>${icon('pin')} ÖRNEK ROTA · GPS KAPALI</p>
      ${paused?'<h2>MOLA &nbsp; <time id="timer"></time></h2>':'<div class="split"><b><small>KALAN</small>1.320 KM</b><b><small>VARIŞ</small>YARIN 18.30</b></div>'}</section>
      ${paused?btn('resume','▶ &nbsp; YOLA DEVAM ET','gold'):btn('pause','Ⅱ &nbsp; MOLA BAŞLAT','gold')+btn('arrive','TESLİMAT NOKTASINA VARDIM →','link')}`;
  }
  if(s.phase==='arrival')return heading('TESLİMAT',s)+scene('dock','<strong>⌖ BERLİN</strong>')+`
    <section class="glass">
      ${btn('photo',art('doc')+(s.photo?'CMR EKLENDİ ✓':'CMR FOTOĞRAFI EKLE')+' <span>›</span>','line')}
      ${btn('signature',art('seal')+(s.signature?'İMZA EKLENDİ ✓':'İMZA AL')+' <span>›</span>','line')}
    </section>
    ${btn('finish','✓ &nbsp; TESLİMATI ONAYLA','gold')}${btn('back','← YOLA DÖN','link')}`;
  return heading('TESLİM EDİLDİ',s)+scene('dock')+`<section class="glass"><h2>İSTANBUL → BERLİN</h2>
    <p>${date(s.finished)} · ${s.breaks.length} MOLA</p>${btn('record:0','SEFER ÖZETİ VE EVRAKLAR','line')}</section>${btn('again','YENİ DENEME SEFERİ','gold')}`;
}
function costs(s){
  return s.expenses.map(x=>`<div class="line">${esc(x.category)} · ${x.rejected?'REDDEDİLDİ':x.pending?'ONAY BEKLİYOR':'ONAYLANDI'}${x.receipt?' · FİŞLİ':''}<span>${price(x.amount,x.currency)}</span></div>`).join('')||'<p>HENÜZ MASRAF YOK</p>';
}
function expenses(s){
  return heading('MASRAFLAR',s)+`<section class="glass">${s.phase==='done'?'<p>SEFER TAMAMLANDI</p>':`
    <form><label>MASRAF TÜRÜ<select name="category">${EXPENSE_TYPES.map(t=>'<option>'+t+'</option>').join('')}</select></label>
    <div class="pair"><label>TUTAR<input name="amount" type="number" inputmode="decimal" required step=".01" min=".01" max="99999999"></label>
    <label>PARA BİRİMİ<select name="currency"><option value="TRY">TL</option><option>EUR</option><option>USD</option></select></label></div>
    <label>FİŞ FOTOĞRAFI · İSTEĞE BAĞLI<input name="receipt" type="file" accept="image/jpeg,image/png" capture="environment"></label>
    <button class="gold">MASRAFI KAYDET</button></form><p>MASRAF MERKEZİN ONAYINA GİDER.</p>`}</section>
    <section class="glass"><h3>SEFER MASRAFLARI</h3>${costs(s)}</section>`;
}
function profile(s){
  return heading('PROFİL',s)+`<section class="glass"><h2>${art('user')} ${linked?esc(s.driver.name):"SÜRÜCÜ A"}</h2><p>${linked?esc(s.driver.branch+" · "+s.vehicle.plate+" · "+s.driver.licence):"ANKARA · 34 NKS 248 · CE"}</p>
    <p>${linked?'AYNI TARAYICIDA MERKEZLE BAĞLI · GERÇEK GİRİŞ YOK':'ÖRNEK VERİ · YALNIZ BU TARAYICIDA SAKLANIR. MERKEZE GÖNDERİLMEZ.'}</p>
    ${btn('events','İŞLEM GEÇMİŞİ →','line')}<a class="line" href="./#drivers">MERKEZ EKRANINA DÖN ↗</a></section>
    <section class="glass"><h3>SEFERLER VE EVRAKLAR</h3>
    ${book.map((item,i)=>btn('record:'+i,esc(item.trips[0].code)+' · '+(item.phase==='done'?'TAMAMLANDI':'DEVAM EDİYOR')+' ›','line')).join('')}</section>`;
}
const field=fieldViews({btn,esc,scene,art,heading,costs,proof});
function render(focus=true){
  if(linked){
    const driver=workspace?.drivers.find(d=>d.id===driverId);
    document.querySelector('header button').hidden=locked||!book.length;
    if(!book.length){
      nav.innerHTML='';
      main.innerHTML=scene('truck')+'<section class="glass"><h2>'+ (locked?'ATAMA AÇILAMADI':esc(driver.name))+'</h2><p>'+(locked?'FİRMA VE SÜRÜCÜYÜ KONTROL EDİN.':'YENİ SEFER BEKLENİYOR · AYNI TARAYICIDA DENEME')+'</p><a class="line" href="./#trips">MERKEZ EKRANINA DÖN ↗</a></section>';
      return;
    }
    if(tab==='chat')unread=false;
  }
  const s=current();
  main.className=tab+' '+s.phase;
  main.innerHTML=({trip:linked?field.trip:trip,expenses,profile,chat:field.chat})[tab](s);
  if(linked){
    main.insertAdjacentHTML('afterbegin','<a class="line" href="./harita.html?'+esc(new URLSearchParams({firma:company,sefer:s.trips[0].id,surucu:driverId}).toString())+'">DURAKLAR VE ADRESLER</a>');
    main.insertAdjacentHTML('afterbegin','<div class="identity">ÖRNEK FİRMA '+(company==='demo-b'?'B':'A')+' · '+esc(s.driver.name)+' · YEREL</div>');
    if(tab==='trip'&&s.trips[0].sharedPlan?.driver===driverId){
      const url='./dorse.html?'+new URLSearchParams({firma:company,sefer:s.trips[0].id,surucu:driverId});
      main.insertAdjacentHTML('afterbegin','<a class="line" target="_blank" rel="noopener" href="'+esc(url)+'">3B YÜKLEME PLANINI AÇ ↗</a>');
    }
    if(tab==='chat'){const list=main.querySelector('.thread');list.scrollTop=list.scrollHeight;}
  }
  nav.innerHTML=[['trip','semi','SEFERİM'],['expenses','coins','MASRAFLAR'],...(linked?[['chat','doc',unread?'MESAJ ●':'MESAJ']]:[]),['profile','user','PROFİL']].map(([id,n,label])=>
    `<button data-act="${id}" aria-pressed="${tab===id}">${art(n)}${label}</button>`).join('');
  if(locked)main.prepend('KAYITLAR OKUNAMADI. KAYDETME KAPALI.');
  clock();
  if(focus){main.querySelector('h1').focus({preventScroll:true});window.scrollTo(0,0);}
}
function modal(title,html){
  dialog.innerHTML=`<div class="heading"><h2 id="title">${title}</h2><button data-act="close" aria-label="KAPAT">✕</button></div>${html}`;
  dialog.showModal();
}
function proof(value){
  if(linked&&value==='sample')return '<div class="sample">CMR · ÖRNEK BELGE</div>';
  if(value==='sample')return '<div class="sample">CMR · ÖRNEK BELGE<br>İSTANBUL → BERLİN<br>34 NKS 248 · 18 TON</div>';
  return /^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(value)?`<img alt="DENEME KAYDI" src="${value}">`:'';
}
function documentView(action){
  const s=current();
  const signature=action==='signature';
  modal(signature?'DENEME İMZASI':'CMR FOTOĞRAFI',`
    <p>SADECE ÖRNEK KULLANIN. GERÇEK BELGE VEYA İMZA EKLEMEYİN.</p>
    ${proof(s[action])}
    ${signature?`<canvas width="600" height="260" aria-label="DENEME ÇİZİM ALANI"></canvas>
    ${btn('clear','ÇİZİMİ TEMİZLE','link')}${btn('sign','İMZAYI KAYDET','gold')}${btn('exampleSign','ÖRNEK ÇİZİM KULLAN','link')}`:
    `<label>ÖRNEK GÖRSEL · JPG / PNG · EN FAZLA 600 KB<input type="file" accept="image/jpeg,image/png"></label>
    ${btn('sample','ÖRNEK CMR KULLAN','gold')}`}`);
  const pad=dialog.querySelector('canvas');
  if(!pad)return;
  const ctx=pad.getContext('2d');
  ctx.lineWidth=5;ctx.strokeStyle='#ffd48d';ctx.lineCap='round';
  function point(e){
    const r=pad.getBoundingClientRect();
    return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e));};
  pad.onpointermove=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return;
    ctx.lineTo(...point(e));ctx.stroke();pad.dataset.ink='yes';
  };
}
function failure(e){
  const message=e.name==='Error'?e.message:'KAYIT YAPILAMADI. TARAYICI DEPOLAMA ALANINI KONTROL EDİN.';
  if(dialog.open){
    let error=dialog.querySelector('[role=alert]');
    if(!error){error=document.createElement('p');error.role='alert';dialog.append(error);}
    error.textContent=message;
  }else notice(message);
}
dialog.onchange=async e=>{
  const file=e.target.files?.[0];
  if(!file)return;
  const input=e.target;
  try{
    if(file.size>600000 || !['image/png','image/jpeg'].includes(file.type))throw Error('600 KB ALTI JPG VEYA PNG SEÇİN.');
    const reader=new FileReader();
    const url=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const img=new Image();img.src=url;await img.decode();
    if(dialog.open && input.isConnected && input.files[0]===file)save('photo',url);
  }catch{failure(Error('GÖRSEL KAYDEDİLEMEDİ. 600 KB ALTI JPG VEYA PNG SEÇİN.'));}
};
// Telefon fotoğrafı büyük olur; kayda girmeden önce küçültülür.
async function kucult(file){
  if(!['image/png','image/jpeg'].includes(file.type))throw Error('FİŞ İÇİN JPG VEYA PNG SEÇİN.');
  const img=new Image(),reader=new FileReader();
  try{img.src=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});await img.decode();}catch{throw Error('FİŞ FOTOĞRAFI OKUNAMADI.');}
  const oran=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(img.naturalWidth*oran));c.height=Math.max(1,Math.round(img.naturalHeight*oran));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.7);
}
main.onsubmit=async e=>{
  e.preventDefault();
  try{
    if(e.target.id==='chat'){save('message',e.target.elements.body.value);return;}
    const f=new FormData(e.target),file=f.get('receipt');
    const value={category:f.get('category'),amount:f.get('amount'),currency:f.get('currency')};
    if(file&&file.size)value.receipt=await kucult(file);
    save('expense',value);notice('MASRAF MERKEZİN ONAYINA GÖNDERİLDİ.');
  }catch(err){failure(err);}
};
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-act]')?.dataset.act;
  if(!action)return;
  try{
    if(['trip','expenses','profile','chat'].includes(action)){tab=action;render();return;}
    if(action==='close')return dialog.close();
    if(action==='events')return modal('İŞLEM GEÇMİŞİ',current().activity.map(row=>`<div class="line">${esc(row.text)}<span>${date(row.at)}</span></div>`).join('')||'<p>HENÜZ İŞLEM YOK</p>');
    if(action.startsWith('record:')){
      const s=book[Number(action.split(':')[1])];
      if(linked)return modal(esc(s.trips[0].code),field.record(s));
      return modal(esc(s.trips[0].code),`<p>İSTANBUL → BERLİN · ${s.breaks.length} MOLA</p>${costs(s)}${proof(s.photo)}${proof(s.signature)}`);
    }
    if(['photo','signature'].includes(action))return documentView(action);
    if(action==='sample')return save('photo','sample');
    const pad=dialog.querySelector('canvas');
    if(action==='clear'){pad.getContext('2d').clearRect(0,0,600,260);delete pad.dataset.ink;return;}
    if(action==='exampleSign'){
      const ctx=pad.getContext('2d');ctx.fillStyle='#ffd48d';ctx.font='bold 54px sans-serif';ctx.fillText('ÖRNEK',192,145);pad.dataset.ink='yes';return;
    }
    if(action==='sign'){
      if(!pad.dataset.ink)throw Error('DENEME İMZASI ÇİZİN.');
      return save('signature',pad.toDataURL());
    }
    save(action);
  }catch(err){failure(err);}
});
if(linked&&!locked)window.addEventListener('storage',event=>{
  if(event.key!==key)return;
  const before=current(),count=inbox(),fresh=localStorage.getItem(key);
  if(raw===fresh)return;
  const fields=Array.from(main.querySelectorAll('[name]')).map(el=>[el.name,el.value]);
  const active=document.activeElement.name;
  try{
    readWorkspace(fresh);
    const changed=current()?.trips[0].id!==before?.trips[0].id;
    const message=inbox()>count;
    if(changed||current()?.phase!==before?.phase||current()?.order?.id!==before?.order?.id)dialog.close();
    if(changed){tab='trip';unread=false;}
    if(message)unread=true;
    render(false);
    if(!changed)for(const [name,value] of fields){
      const input=main.querySelector('[name="'+name+'"]');
      if(input){input.value=value;if(active===name)input.focus({preventScroll:true});}
    }
    if(changed||message)notice(changed?'YENİ SEFER ATANDI':'MERKEZDEN MESAJ GELDİ');
  }catch{locked=true;book=[];dialog.close();render(false);}
});
render(false);
