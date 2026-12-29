import {csv,isoToday,upper,isDate,CURRENCIES,round,sampleRates} from './domain.js';
import {cashSummary,schedule,estimate,commitEstimate,ownTrips,calendarFile,performance,amountLabel} from './agenda-model.js';
import {statementView} from './statement.js';
import {quotes} from './quotes.js';
import {archiveView} from './archive.js';

const labels={dates:'VADE VE BELGELER',ledger:'CARİ EKSTRE',quote:'TEKLİFLER',pay:'HAKEDİŞ',fuel:'YAKIT',report:'PERFORMANS',files:'DOSYALAR'};

const select=(title,key,items,value,options)=>`<label>${title}<select name="${key}">${options(items,value)}</select></label>`;
function download(bytes,filename,type){
 const url=URL.createObjectURL(new Blob([bytes],{type}));
 const link=document.createElement('a');link.href=url;link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function agendaShell(){
 return '<section class="agenda"><div class="ac-tabs">'+Object.entries(labels).map(([k,label])=>'<button data-pane="'+k+'">'+label+'</button>').join('')+'</div><div id="ac-body"></div></section>';
}
export function bindAgenda({data,view,e,options,save,toast,paymentDialog,cardDialog,companyId,orderFromQuote}){
 const today=isoToday();
 const panel=document.querySelector('#ac-body');
 const ac=view.ac??={pane:'dates',scope:'ALL',range:'ALL',group:'vehicles',period:'ALL',currency:'TRY'};
 const branch=view.branch;
 const trips=ownTrips(data,branch);
 const formSelect=(title,key,items,val)=>select(title,key,items,val,options);
 const currency=(val)=>formSelect('PARA BİRİMİ','currency',CURRENCIES.map(c=>[c,c==='TRY'?'TL':c]),val);
 const tabs=document.querySelectorAll('[data-pane]');
 const buttons=(csv=true)=>`<div class="ac-tools">${csv?'<button id="ac-csv">EXCEL · CSV</button>':''}<button data-action="print">YAZDIR / PDF</button></div>`;
 const list=(rows,fn)=>rows.map(fn).join('')||'<p class="ac-empty">BU SEÇİMDE KAYIT YOK.</p>';
 const info=(name,value)=>`<div><small>${name}</small><strong>${e(value)}</strong></div>`;
 const change=(keys,fn)=>keys.forEach(k=>{
   const control=panel.querySelector('[name="'+k+'"]');
   control.onchange=()=>{ac[k]=control.value;fn();panel.querySelector('[name="'+k+'"]').focus()};
 });
 const output=(rows,label)=>panel.querySelector('#ac-csv').onclick=()=>download(csv(rows),label+'-'+today+'.csv','text/csv;charset=utf-8');
 function persist(next,text){
   next.activity.unshift({at:new Date().toISOString(),text});
   return save(next,text);
 }
 function dates(){
   const all=schedule(data,branch);
   const rows=all.filter(x=>(ac.scope==='ALL'||x.type===ac.scope)&&(
     ac.range==='ALL'||ac.range==='missing'&&x.left===null||x.left!==null&&(
     ac.range==='late'&&x.left<0||ac.range==='today'&&x.left===0||x.left>=0&&x.left<=Number(ac.range))));
   const cash=cashSummary(rows);
   panel.innerHTML=`<div class="ac-metrics">
     ${[['late','SÜRESİ GEÇEN',all.filter(x=>x.left<0).length],['today','BUGÜN',all.filter(x=>x.left===0).length],['30','ÖNÜMÜZDEKİ 30 GÜN',all.filter(x=>x.left!==null&&x.left>=0&&x.left<=30).length],['missing','TARİHSİZ',all.filter(x=>x.left===null).length]].map(([k,title,n])=>`<button data-range="${k}" aria-pressed="${ac.range===k&&ac.scope==='ALL'}">${info(title,n)}</button>`).join('')}</div>
   <div class="ac-bar">
   ${formSelect('KAYIT TÜRÜ','scope',[['ALL','TÜMÜ'],['customer','MÜŞTERİ ALACAĞI'],['carrier','TAŞIYICI BORCU'],['drivers','SÜRÜCÜ BELGELERİ'],['vehicles','ARAÇ BELGELERİ']],ac.scope)}
   ${formSelect('SÜRE','range',[['ALL','TÜM TARİHLER'],['late','GECİKEN'],['today','BUGÜN'],['7','7 GÜN'],['30','30 GÜN'],['missing','TARİHSİZ']],ac.range)}
   <button id="ac-calendar">TAKVİME İNDİR</button>${buttons()}</div>
   <p>ŞUBEDEKİ TÜM DÖNEMLER · ${rows.length} KAYIT · TARİHSİZLER TAKVİM DOSYASINA EKLENMEZ.</p>
   ${cash.length?`<details class="cash"><summary>NAKİT PLANI · SEÇİLİ VADELER</summary><p>YALNIZCA AÇIK MÜŞTERİ VE TAŞIYICI HESAPLARI. TARİHSİZ TUTARLAR NETE DAHİL DEĞİLDİR.</p>
     ${cash.map(x=>`<div>${[['incoming','TAHSİLAT'],['outgoing','ÖDEME'],['net','NET'],['undated','TARİHSİZ']].map(([k,label])=>info(label,amountLabel(x[k],x.currency))).join('')}</div>`).join('')}</details>`:''}
   <div class="ac-rows">${list(rows,(x,i)=>`<article>
   ${info(x.label,x.title)}${info(x.office,x.balance?amountLabel(x.balance,x.currency):'BELGE BİTİŞİ')}
   <div class="${x.left<0?'ac-red':'ac-gold'}"><small>${x.date?x.date.split('-').reverse().join('.'):'—'}</small>${x.state}</div>
   <div class="ac-tools">${x.type==='carrier'?'<button data-due="'+i+'">VADE</button>':''}<button data-row="${i}">${x.balance?x.type==='carrier'?'ÖDEME':'TAHSİLAT':'KARTI AÇ'}</button></div>
   </article>`)}</div>`;
   change(['scope','range'],dates);
   panel.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{ac.scope='ALL';ac.range=b.dataset.range;dates();panel.querySelector('[data-range="'+ac.range+'"]').focus()});
   panel.querySelectorAll('[data-row]').forEach(b=>b.onclick=()=>{
     const row=rows[+b.dataset.row];
     if(row.balance)paymentDialog(row.type,row.id);else cardDialog(row.type,row.id);
   });
   panel.querySelectorAll('[data-due]').forEach(b=>b.onclick=()=>{
     const row=rows[+b.dataset.due];
     const form=document.createElement('form');form.className='ac-bar';
     form.innerHTML='<label>ÖDEME VADESİ<input required type="date" value="'+row.date+'"></label><button class="primary">KAYDET</button><button type="button">VAZGEÇ</button>';
     b.parentElement.replaceWith(form);form.querySelector('input').focus();
     form.querySelector('[type=button]').onclick=dates;
     form.onsubmit=ev=>{
       ev.preventDefault();
       const next=structuredClone(data),t=next.trips.find(t=>t.id===row.id);
       const value=form.querySelector('input').value;
       if(!isDate(value))return;
       t.payDue=value;persist(next,t.code+' · ÖDEME VADESİ KAYDEDİLDİ.');
     };
   });
   panel.querySelector('#ac-calendar').onclick=()=>{
     if(!rows.some(x=>x.date))return toast('TARİHLİ KAYIT YOK.');
     download(calendarFile(rows,companyId),'AJANDA-'+today+'.ics','text/calendar;charset=utf-8');
   };
   output([['TÜR','KAYIT','ŞUBE','TARİH','DURUM','KALAN','PARA BİRİMİ'],...rows.map(x=>[x.label,x.title,x.office,x.date,x.state,x.balance??'',x.currency??''])],'AJANDA');
 }
 function report(){
   const months=[...new Set(trips.map(t=>t.date.slice(0,7)))].sort().reverse();
   const rows=performance(data,branch,ac.currency,ac.group,ac.period);
   const cols=[['count','SEFER'],['done','TESLİM'],['revenue','GELİR'],['cost','GİDER'],['wage','GİDERDEKİ HAKEDİŞ'],['profit','KÂR']];
   const totals=Object.fromEntries(cols.map(([k])=>[k,rows.reduce((s,x)=>s+x[k],0)]));
   panel.innerHTML=`<div class="ac-bar">${formSelect('KIRILIM','group',[['vehicles','ARAÇ'],['drivers','SÜRÜCÜ'],['routes','GÜZERGÂH'],['lanes','YURT İÇİ / ULUSLARARASI'],['source','ÖZMAL / TAŞIYICI']],ac.group)}
     ${formSelect('SEFER AYI','period',[['ALL','TÜM DÖNEMLER'],...months.map(x=>[x,x])],ac.period)}
     ${currency(ac.currency)}${buttons()}</div>
     <p>YÜRÜTÜLEN SEFERLER · İŞLEM KURLARI · TÜM SEFER GİDERLERİ DAHİL. ŞUBE SEÇİLDİĞİNDE BAŞKA ŞUBEDEN ALINAN İŞİN GELİRİ İÇ TAŞIMA BEDELİDİR.</p>
     <div class="cash"><div>${info('SEFER / TESLİM',totals.count+' / '+totals.done)}${info('GELİR',amountLabel(totals.revenue,ac.currency))}${info('GİDER',amountLabel(totals.cost,ac.currency))}${info('KÂR',amountLabel(totals.profit,ac.currency))}</div></div>
     <div class="ac-report">${list(rows,x=>`<article><h2>${e(x.title)}</h2>${cols.map(([k,label],i)=>info(label,i<2?x[k]:amountLabel(x[k],ac.currency))).join('')}</article>`)}</div>`;
   change(['group','period','currency'],report);
   output([['KAYIT',...cols.map(c=>c[1]),'PARA BİRİMİ'],...rows.map(x=>[x.title,...cols.map(([k])=>round(x[k])),ac.currency])],'PERFORMANS');
 }

 function calculate(){
   const fuel=ac.pane==='fuel';
   if(!trips.length){panel.innerHTML='<p>BU ŞUBEDE YÜRÜTÜLEN SEFER YOK.</p>';return}
   const records=data.expenses.filter(x=>(fuel?x.fuelPlan:x.wage)&&trips.some(t=>t.id===x.tripId)).reverse();
   const available=trips.filter(t=>fuel||!records.some(r=>r.tripId===t.id));
   const driver=t=>data.drivers.find(d=>d.id===t.driverId)?.name;
   const num=(label,k,initial='')=>`<label>${label}<input name="${k}" type="number" step="any" min="0.0001" required value="${initial}"></label>`;
   panel.innerHTML=`<div class="ac-calc">${available.length?`<form>
   ${formSelect('YÜRÜTÜLEN SEFER','trip',available.map(t=>[t.id,t.code+' · '+driver(t)+' · '+t.origin+' / '+t.destination]),ac.trip)}
   ${fuel?'<input type="hidden" name="method" value="YAKIT">':formSelect('HESAP ŞEKLİ','method',[['KM','KİLOMETRE'],['SAAT','SAAT'],['YÜZDE','SEFER GELİRİNDEN YÜZDE']],'KM')}
   <div id="basis" class="ac-bar"></div>
   <div class="ac-bar">${currency(ac.currency)}<label>GİDER TARİHİ<input type="date" name="date" value="${today}" required></label></div>
   <div class="ac-bar">${num('1 AVRO · TL','EUR',sampleRates.EUR)}${num('1 DOLAR · TL','USD',sampleRates.USD)}</div>
   <label>NOT<input name="notes" maxlength="150"></label>
   <p>ÖRNEK KURLARI KONTROL EDİN. BAŞLANGIÇ MALİYETİNE DAHİL TUTARI TEKRAR EKLEMEYİN.</p>
   <strong id="ac-total"></strong><label class="ac-confirm"><input required type="checkbox" name="approve"> EK SEFER GİDERİ OLARAK KAYDETMEYİ ONAYLIYORUM.</label>
   <button class="primary">GİDERİ KAYDET</button></form>`:'<p>TÜM SEFERLERDE HAKEDİŞ KAYITLI.</p>'}
   <section><h2>${fuel?'YAKIT MALİYETİ':'SÜRÜCÜ HAKEDİŞİ'}</h2><output aria-live="polite">—</output>
   <p>${fuel?'MESAFE VE ORTALAMA TÜKETİMLE TAHMİN. HER KAYIT AYRI BİR GİDERDİR.':'YÜZDE HESABI SİPARİŞLERİN BRÜT TOPLAMINI VE İŞLEM KURLARINI KULLANIR. HER SEFER İÇİN TEK KAYIT.'}</p>
   <p>YÜRÜTEN ŞUBEYE İŞLENİR. BANKA İŞLEMİ YAPILMAZ.</p></section></div>
   <div class="ac-bar"><h2>KAYITLAR</h2>${buttons()}</div>
   <div class="ac-rows">${list(records,(x,i)=>`<article>
     ${info(x.date,trips.find(t=>t.id===x.tripId).code+' · '+x.branch)}
     ${info(x.wage?'HAKEDİŞ':'YAKIT',x.notes)}${info('TUTAR',amountLabel(x.amount,x.currency))}
     ${fuel?'':x.settled?info('ÖDENDİ',x.settled):'<button data-settle="'+i+'">ÖDEMEYİ İŞLE</button>'}
   </article>`)}</div>`;
   output([['TARİH','SEFER','ŞUBE','AÇIKLAMA','TUTAR','PARA BİRİMİ','ÖDEME TARİHİ'],...records.map(x=>[x.date,trips.find(t=>t.id===x.tripId).code,x.branch,x.notes,x.amount,x.currency,x.settled||''])],fuel?'YAKIT':'HAKEDIS');
   panel.querySelectorAll('[data-settle]').forEach(b=>b.onclick=()=>{
     const row=records[+b.dataset.settle];
     const confirm=document.createElement('button');
     confirm.textContent='BUGÜN ÖDENDİ · ONAYLA';
     confirm.onclick=()=>{
       const next=structuredClone(data);
       next.expenses.find(x=>x.id===row.id).settled=isoToday();
       persist(next,'HAKEDİŞ ÖDENDİ · '+amountLabel(row.amount,row.currency));
     };
     b.replaceWith(confirm);confirm.focus();
   });
   const form=panel.querySelector('form');
   if(!form)return;
   const f=form.elements;
   function basis(){
     panel.querySelector('#basis').innerHTML=fuel?num('MESAFE · KM','distance')+num('LİTRE / 100 KM','consumption')+num('LİTRE FİYATI','price'):f.method.value==='YÜZDE'?num('GELİR PAYI · %','percent'):num(f.method.value,'quantity')+num('BİRİM ÜCRET','price');
   }
   function input(){
     const values=Object.fromEntries(new FormData(form));
     return {...values,rates:{TRY:1,EUR:+values.EUR,USD:+values.USD}};
   }
   function preview(){
     const result=panel.querySelector('output');
     try{
       const x=input(),t=available.find(t=>t.id===x.trip);
       const calc=estimate(data,t,x);
       panel.querySelector('#ac-total').textContent=calc.unit+' · '+amountLabel(calc.amount,x.currency);
       result.textContent=amountLabel(calc.amount,x.currency)+'\n'+calc.basis+'\n'+t.executor+' · '+driver(t);
     }catch(err){result.textContent=err.message;panel.querySelector('#ac-total').textContent=''}
   }
   basis();
   form.oninput=ev=>{
     if(ev.target===f.method)basis();
     if(ev.target!==f.approve)f.approve.checked=false;
     preview();
   };
   form.onsubmit=ev=>{
     ev.preventDefault();
     try{
       const x=input(),next=structuredClone(data);
       if(!x.approve)return;
       ac.trip=x.trip;
       const row=commitEstimate(next,x.trip,x);
       persist(next,(fuel?'YAKIT':'HAKEDİŞ')+' GİDERİ KAYDEDİLDİ · '+amountLabel(row.amount,row.currency));
     }catch(err){panel.querySelector('output').textContent=err.message}
   };
 }
 function draw(){
   tabs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.pane===ac.pane));
   if(ac.pane==='dates')dates();
   else if(ac.pane==='quote')quotes({panel,data,branch,e,options,persist,orderFromQuote,companyId});
   else if(ac.pane==='ledger')statementView({data,branch,ac,panel,e,formSelect,buttons,info,change,output});
   else if(ac.pane==='report')report();
   else if(ac.pane==='files')archiveView({panel,data,branch,companyId,options,e,download,toast,ac});
   else calculate();
 }
 tabs.forEach(b=>b.onclick=()=>{ac.pane=b.dataset.pane;draw()});
 draw();
}