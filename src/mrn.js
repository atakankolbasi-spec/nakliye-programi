import {background} from './mrn-watch.js';
import {companyKey} from './dispatch.js';
import {seed} from './data.js';
import {normalize,valid,parseRows,proofFor,alertFor} from './mrn-model.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
const stamp=s=>s?s.slice(0,10).split('-').reverse().join('.')+' · '+s.slice(11,16)+' UTC':'—';
const sample={number:'26TRDEMO0000000001',kind:'T1',events:parseRows(`Transit Turkey 04/05/2026 - 10:30 Released at Departure
Transit Bulgaria 05/05/2026 - 06:10 Notification of Crossing Frontiers
Transit Romania 06/05/2026 - 12:00 Arrived at Destination
Transit Romania 06/05/2026 - 12:35 Control Results sent by office of Destination`)};
const company=()=>localStorage.getItem('nakliye.preview.company')==='demo-b'?'demo-b':'demo-a';
const params=new URLSearchParams(location.search);
const say=text=>$('message').textContent=text;
try{
 const firm=company(), key=companyKey(firm), store=key+'.mrn';
 if(params.has('firma')&&params.get('firma')!==firm) throw Error('FİRMA DEĞİŞTİ. SEFERİ AKTİF FİRMADAN AÇIN.');
 const base=localStorage.getItem(key), border=localStorage.getItem(key+'.v5');
 const trips=(JSON.parse(base)||seed(firm)).trips;
 if(!trips.length) throw Error('ÖNCE BİR SEFER OLUŞTURUN.');
 const trip=id=>trips.find(t=>t.id===id);
 const start=trip(params.get('sefer'))||trip('t3')||trips[0];
 let snapshot=localStorage.getItem(store), saved=JSON.parse(snapshot)||[];
 const source=[];
 for(const row of JSON.parse(border)?.rows||[]){
   const number=normalize(String(row.mrn||''));
   if(row.type==='border'&&trip(row.ref)&&['T1','T2'].includes(row.doc)&&valid(number)&&!source.some(r=>r.number===number))
     source.push({number,kind:row.doc,trip:row.ref,events:[],fromBorder:true});
 }
 const records=()=>[...saved,...source.filter(r=>!saved.some(s=>s.number===r.number))];
 const active=()=>records().filter(r=>!r.archived);
 const label=r=>[r===sample?'ÖRNEK':trip(r.trip)?.code||'SEFER BULUNAMADI',r.kind,r.number].join(' · ');
 let current=active().find(r=>r.trip===start.id)||(!params.has('sefer')&&active()[0])||sample;
 const messages={
   ok:'AB SONUCU ALINDI',empty:'AB’DE BİLGİ BULUNAMADI',busy:'BİRAZ SONRA TEKRAR DENEYİN',
   format:'AB YANITI OKUNAMADI',offline:'AB BAĞLANTISI KURULAMADI',blocked:'YEREL SORGU BAĞLANTISI GEREKLİ'
 };
 const pending=new Set();
 function showSync(){
   const r=current;
   $('sync').hidden=r===sample||!!r.example;
   $('refresh').disabled=pending.has(r.number);
   const mode=r.proof?'OTOMATİK TAKİP DURDU':r.auto!==false?'OTOMATİK · 30 DK':'ELLE YENİLEME';
   const info=r.checked?messages[r.status]+' · '+stamp(r.checked):'HENÜZ SORGULANMADI';
   $('notice').textContent=pending.has(r.number)?'AB’DE SORGULANIYOR…':mode+' · '+info+
     (r.events.length&&r.checked&&r.status!=='ok'?' · KAYITLI HAREKETLER KORUNDU':'');
 }
 async function refresh(){
   const r=current;
   if(r===sample||r.example||pending.has(r.number)||firm!==company()||snapShotChanged()){
     if(firm!==company()||snapShotChanged())say('KAYITLAR DEĞİŞTİ. SAYFAYI YENİLEYİN.');
     return;
   }
   const before=snapshot;
   pending.add(r.number);
   showSync();
   try{
     let status='offline',events=r.events;
     try{
       const res=await fetch('/api/mrn',{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({number:r.number}),signal:AbortSignal.timeout(15000),redirect:'error'});
       if(res.status===404||res.status===405)status='blocked';
       else{
         const result=await res.json();
         status=Object.hasOwn(messages,result.status)?result.status:'format';
         if(status==='ok'){
           status='format';
           events=parseRows(result.rows,r.events,true);
           status='ok';
         }
       }
     }catch{}
     if(before!==snapshot||current!==r)return;
     const next={...r,checked:new Date().toISOString(),status,events};
     persist(next);
     current=next;
     if(!$('editor').open){
       const focused=document.activeElement.id;
       render();
       if(focused==='edit')$('edit').focus({preventScroll:true});
     }
     else $('editor').addEventListener('close',()=>render(),{once:true});
     if(editing===r)editing=next;
   }catch(error){say(error.message)}
   finally{pending.delete(r.number);showSync()}
 }
 function tick(){
   if(firm===company()&&!snapShotChanged()&&current.auto&&!current.proof&&!document.hidden&&!$('editor').open&&
     (!current.checked||Date.now()-Date.parse(current.checked)>=1800000)) refresh();
 }
 $('refresh').onclick=refresh;
 const form=$('form'), fields=form.elements;
 fields.trip.replaceChildren(...trips.map(t=>new Option([t.code,t.origin,t.destination].join(' · '),t.id)));
 function persist(next){
   if(firm!==company()||snapShotChanged()) throw Error('KAYITLAR DEĞİŞTİ. SAYFAYI YENİLEYİN.');
   const value=JSON.stringify([next,...saved.filter(r=>r.number!==next.number)]);
   try{localStorage.setItem(store,value)}catch{throw Error('KAYDEDİLEMEDİ. TARAYICI DEPOLAMASINI KONTROL EDİN.')}
   snapshot=value;
   saved=JSON.parse(value);
   monitor();
 }
 function snapShotChanged(){
   return snapshot!==localStorage.getItem(store)||base!==localStorage.getItem(key)||border!==localStorage.getItem(key+'.v5');
 }
 function list(){
   const q=$('search').value.trim().toLocaleUpperCase('tr-TR');
   const index=$('filter').selectedIndex;
   const rows=records().filter(r=>{
     const status=alertFor(r);
     return !!r.archived===(index===6)&&[true,!r.proof,status==='SÜRE DOLDU',status.startsWith('SON '),!r.due&&!r.proof,!!r.proof,true][index]&&
       ([label(r),...r.events.map(e=>e.country)].join(' ').includes(q)||r.number.includes(normalize($('search').value)));
   });
   $('list').innerHTML=rows.map(r=>`<article><b>${esc(label(r))}</b><span>${esc(r.events.at(-1)?.country||'HAREKET YOK')}</span><span>${alertFor(r)}<small>${stamp(r.due)}</small></span>
   ${r.archived?'':`<button data-open="${r.number}">İNCELE</button>`}<button data-toggle="${r.number}">${r.archived?'GERİ AL':'ARŞİVLE'}</button></article>`).join('')||'<p>BU SEÇİMDE KAYIT YOK.</p>';
 }
 function render(){
   const r=current,last=r.events.at(-1),demo=r===sample;
   $('pick').replaceChildren(...[...active(),sample].map(x=>new Option(label(x),x===sample?'':x.number)));
   $('pick').value=demo?'':r.number;
   $('copy').disabled=demo;
   showSync();
   const stops=r.events.filter((x,i)=>x.country!==r.events[i-1]?.country).slice(-3).reverse();
   $('detail').innerHTML=`<section class="hero"><div><strong>${demo||r.example?'ÖRNEK VERİ':last?.ab||(!last&&r.checked)?'AB SORGUSU':r.fromBorder?'GÜMRÜK DOSYASI':last?'ELLE AKTARIM':'MRN TAKİBİ'} · SON BİLDİRİM</strong>
   <h2>${esc(last?.state||messages[r.status]||'SONUÇ BEKLENİYOR')}</h2>
   ${last?esc(last.country)+' · '+stamp(last.utc):'AB’DEN GÜNCELLEYİN VEYA SONUÇ EKLEYİN.'}</div>
   <div class="route">${stops.map(x=>'<span>'+esc(x.country)+'</span>').join('')}<small>TEMSİLİ ROTA</small></div></section>
   <div class="head"><h2>TRANSİT HAREKETLERİ</h2><strong class="pill">${r.proof?'İBRA TEYİDİ GİRİLDİ':'◷ İBRA TEYİT EDİLMEDİ'}</strong>
   <button class="gold" id="edit">${demo?'ÖRNEĞİ SEFERE EKLE':'SONUÇ EKLE / DÜZENLE'}</button></div>
   <div class="history"><div class="line titles"><span>ÜLKE</span><span>TARİH VE SAAT · UTC</span><span>GÜMRÜK İŞLEMİ</span></div>
   ${r.events.map(x=>`<div class="line"><span><i class="${esc(x.code)}"></i>${esc(x.country)}</span><span>${stamp(x.utc)}</span><span>${esc(x.state)}</span></div>`).join('')||'<p>HENÜZ HAREKET YOK.</p>'}</div>
   <p id="due"></p>`;
   const existing=demo&&records().find(x=>x.number===sample.number);
   if(existing) $('edit').textContent=existing.archived?'ÖRNEK ARŞİVDE':'KAYITLI ÖRNEĞİ AÇ';
   $('edit').onclick=()=>{
     if(!existing) return edit(r);
     if(existing.archived){
       $('search').value=sample.number;
       $('filter').selectedIndex=6;
       list();
       $('filter').focus();
     }else{current=existing;render();$('edit').focus()}
   };
   update();
 }
 function update(){
   $('due').textContent=current.proof?'İBRA TEYİDİ · '+current.proof.ref+' · '+stamp(current.proof.date):alertFor(current)+(current.due?' · SON SÜRE '+stamp(current.due):'');
   list();
 }
 let editing;
 function edit(r){
   editing=r;
   form.reset();
   fields.trip.value=r?.trip||current.trip||start.id;
   fields.kind.value=r?.kind||'T1';
   fields.number.value=r?.number||'';
   fields.number.readOnly=!!r;
   const demo=r===sample||!!r?.example;
   fields.auto.closest('label').hidden=demo;
   $('explain').hidden=demo;
   fields.auto.disabled=demo;
   fields.auto.checked=!demo&&(!r||r.auto!==false);
   $('title').textContent=r?'MRN · '+r.number:'YENİ MRN';
   $('message').textContent='';
   fields.due.value=r?.due||'';
   fields.date.value=r?.proof?.date||'';
   fields.reference.value=r?.proof?.ref||'';
   $('proof').open=!!r?.proof;
   $('error').textContent='';
   $('editor').showModal();
   (r?fields.rows:fields.number).focus();
 }
 form.onsubmit=e=>{
   e.preventDefault();
   try{
     const values=Object.fromEntries(new FormData(form));
     const number=normalize(values.number);
     if(!valid(number)) throw Error('MRN 18 KARAKTER OLMALI. YIL VE ÜLKE KODUNU KONTROL EDİN.');
     if((!editing||editing===sample)&&records().some(r=>r.number===number)) throw Error('BU MRN KAYITLI. LİSTEYİ VE ARŞİVİ KONTROL EDİN.');
     const events=editing?.events||[];
     const next={...editing,auto:values.auto==='on',number,example:editing===sample||!!editing?.example,kind:values.kind,trip:values.trip,due:values.due,
       proof:proofFor(values.date,values.reference),
       events:values.rows.trim()?parseRows(values.rows,events):events};
     persist(next);
     current=next;
     $('editor').close();
     $('filter').selectedIndex=0;
     $('search').value='';
     render();
     $('edit').focus();
     say('SEFERE KAYDEDİLDİ · '+(next.events.length-events.length)+' YENİ HAREKET');
     if(next.auto&&!next.proof) refresh();
   }catch(error){$('error').textContent=error.message}
 };
 $('new').onclick=()=>edit(null);
 $('close').onclick=()=>$('editor').close();
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(current.number);say('MRN KOPYALANDI. AB SAYFASINA YAPIŞTIRIN.')}
   catch{say('KOPYALANAMADI. MRN’Yİ ELLE KOPYALAYIN.')}
 };
 $('pick').onchange=e=>{current=active().find(r=>r.number===e.target.value)||sample;render();say('');tick()};
 $('search').oninput=list;
 $('filter').onchange=list;
 $('list').onclick=e=>{
   const {open,toggle}=e.target.dataset;
   const row=records().find(r=>r.number===(open||toggle));
   if(!row) return;
   if(open){current=row;render();tick();$('pick').focus();say('');return}
   try{
     persist({...row,archived:!row.archived});
     if(current.number===toggle) current=active()[0]||sample;
     render();
     $('filter').focus();
     say(row.archived?'KAYIT GERİ ALINDI.':'KAYIT ARŞİVLENDİ.');
   }catch(error){say(error.message)}
 };
 $('watchButton').onclick=()=>{
   $('news').hidden=!$('news').hidden;
   $('watchButton').setAttribute('aria-expanded',String(!$('news').hidden));
 };
 let serial=0,failed=false;
 async function monitor(action='sync',ack){
   const ticket=++serial;
   try{
     const {items,notes}=await background(firm,action,ack);
     if(ticket!==serial||firm!==company()||snapShotChanged())return;
     failed=false;
     const errors=items.filter(x=>x.status&&!['ok','empty'].includes(x.status)).length;
     $('watchState').textContent='ARKA PLAN AÇIK · '+items.length+' BELGE · 30 DK'+(errors?' · '+errors+' SORGU HATASI':'');
     $('bell').textContent='BİLDİRİMLER · '+notes.length;
     $('read').hidden=!notes.length;
     $('read').onclick=()=>monitor('read',notes[0]?.id);
     $('changes').innerHTML=notes.map(n=>`<article><b>${esc(n.kind)} · …${esc(n.number.slice(-4))}</b><span>${esc(n.country)} · ${esc(n.state)}<small>${stamp(n.utc)}${n.sent===false?' · WINDOWS BİLDİRİMİ GÖNDERİLEMEDİ':''}</small></span><button data-note="${esc(n.number)}">İNCELE</button></article>`).join('')||'<p>YENİ DURUM DEĞİŞİKLİĞİ YOK.</p>';
     if(pending.size||$('editor').open||$('list').contains(document.activeElement))return;
     const changes=new Map();
     const open=active();
     for(const x of items){
       const r=open.find(a=>a.number===x.number);
       if(!r||!x.checked||r.proof||r.auto===false||r.example)continue;
       if(x.checked<=(Date.parse(r.checked)||0)){
         if(x.rows){
           const events=parseRows(x.rows,r.events,true);
           if(events.length>r.events.length)changes.set(x.number,{...r,events});
         }
         continue;
       }
       changes.set(x.number,{...r,checked:new Date(x.checked).toISOString(),status:x.status,
         events:x.rows?parseRows(x.rows,r.events,true):r.events});
     }
     if(changes.size){
       const value=JSON.stringify([...saved.map(r=>changes.get(r.number)||r),...[...changes.values()].filter(x=>!saved.some(r=>r.number===x.number))]);
       localStorage.setItem(store,value);
       snapshot=value;
       saved=JSON.parse(value);
       if(current!==sample)current=changes.get(current.number)||current;
       const focus=document.activeElement.id;
       render();
       if(focus==='edit')$('edit').focus({preventScroll:true});
     }
   }catch{
     if(ticket!==serial)return;
     failed=true;
     $('watchState').textContent='ARKA PLAN DOĞRULANAMADI · BAĞLANTIYI KONTROL EDİN';
   }
 }
 $('changes').onclick=e=>{
   const r=active().find(x=>x.number===e.target.dataset.note);
   if(r){current=r;render();$('pick').focus()}
   else if(e.target.dataset.note)say('KAYIT AKTİF LİSTEDE YOK. ARŞİVİ KONTROL EDİN.');
 };
 monitor().finally(tick);
 setInterval(()=>{if(!document.hidden&&!snapShotChanged()&&firm===company())monitor(failed?'sync':'poll')},15000);

 render();
 $('app').hidden=false;
 setInterval(tick,30000);
 document.addEventListener('visibilitychange',tick);
 setInterval(()=>{if(!document.activeElement.closest('#list')) update()},30000);
 addEventListener('storage',e=>{
   if(firm!==company()||!e.key){
     $('editor').close();
     $('app').hidden=true;
     say('FİRMA VEYA KAYITLAR DEĞİŞTİ. SAYFAYI YENİLEYİN.');
   }else if(snapShotChanged()) say('KAYITLAR DEĞİŞTİ. SAYFAYI YENİLEYİN.');
 });
 addEventListener('pageshow',()=>{if(firm!==company()||snapShotChanged()) location.reload()});
}catch(error){say(error.message)}