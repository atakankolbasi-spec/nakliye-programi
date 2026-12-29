import {round,upper} from './domain.js';
import {amountLabel} from './agenda-model.js';

export function statement(data,branch,side,id){
 const customer=side==='customer';
 const orders=(customer?data.orders:data.trips).filter(x=>
   (branch==='ALL'||branch===(customer?x.branch:x.executor))&&
   id===(customer?x.customerId:data.vehicles.find(v=>v.id===x.vehicleId)?.carrierId));
 const lines=[],totals={};
 for(const x of orders){
   const amount=customer?x.amount:x.cost;
   const currency=x.currency,office=customer?x.branch:x.executor;
   const paid=(data.payments??[]).filter(p=>p.referenceId===x.id&&p.side===side);
   const opening=round((x.paid??0)-paid.reduce((sum,p)=>sum+p.amount,0));
   const record={code:x.code,office,currency};
   const due=(customer?x.due:x.payDue)||'';
   lines.push({...record,date:x.date,title:customer?'SİPARİŞ':'TAŞIMA',charge:amount,payment:0,due});
   if(opening>0)lines.push({...record,date:x.date,title:'KAYITTA ÖDENMİŞ',charge:0,payment:opening});
   for(const p of paid)lines.push({...record,date:p.date,title:(customer?'TAHSİLAT':'ÖDEME')+' · '+p.method,charge:0,payment:p.amount});
   const total=totals[currency]??={amount:0,paid:0,balance:0};
   total.amount=round(total.amount+amount);
   total.paid=round(total.paid+(x.paid??0));
   total.balance=round(total.amount-total.paid);
 }
 const running={};
 lines.sort((a,b)=>a.date.localeCompare(b.date)||a.code.localeCompare(b.code));
 for(const x of lines){
   running[x.currency]=round((running[x.currency]??0)+x.charge-x.payment);
   x.balance=running[x.currency];
 }
 return {lines,totals};
}
export function statementView({data,branch,ac,panel,e,formSelect,buttons,info,change,output}){
 const customer=ac.side!=='carrier',side=customer?'customer':'carrier';
 const names=data[customer?'customers':'carriers'];
 const id=names.some(x=>x.id===ac.account)?ac.account:names[0]?.id;
 const name=names.find(x=>x.id===id)?.name;
 const {lines,totals}=id?statement(data,branch,side,id):{lines:[],totals:{}};
 panel.innerHTML=`<div class="ac-bar">
 ${formSelect('HESAP TÜRÜ','side',[['customer','MÜŞTERİ'],['carrier','TAŞIYICI']],side)}
 ${formSelect('CARİ','account',names.map(x=>[x.id,x.name+(x.archived?' · ARŞİV':'')]),id)}
 ${buttons()}</div>
 <h2 class="ac-ledger-title">${e(upper(name||'KAYIT YOK'))} · ${branch==='ALL'?'TÜM ŞUBELER':e(branch)}</h2>
 <p>TÜM TARİHLER · PARA BİRİMİNE GÖRE BAKİYE. KAYITTA ÖDENMİŞ TUTARLAR İLK KAYDIN TARİHİNDE GÖSTERİLİR. RESMÎ EKSTRE DEĞİLDİR.</p>
 ${Object.entries(totals).map(([c,total])=>`<div class="cash"><div>${info('PARA BİRİMİ',c==='TRY'?'TL':c)}${info('TOPLAM',amountLabel(total.amount,c))}${info(customer?'TAHSİLAT':'ÖDEME',amountLabel(total.paid,c))}${info(customer?'ALACAK':'BORÇ',amountLabel(total.balance,c))}</div></div>`).join('')}
 <div class="ac-rows">${lines.map(x=>`<article>
   ${info(x.date,x.code+' · '+x.office)}
   ${info(x.title,x.due?'VADE · '+x.due:'—')}
   ${info(x.payment?'ÖDENEN':'BEDEL',amountLabel(x.payment||x.charge,x.currency))}
   ${info('BAKİYE',amountLabel(x.balance,x.currency))}
 </article>`).join('')||'<p>BU SEÇİMDE HAREKET YOK.</p>'}</div>`;
 change(['account','side'],()=>statementView({data,branch,ac,panel,e,formSelect,buttons,info,change,output}));
 output([['CARİ','ŞUBE','TARİH','KAYIT','TÜR','VADE','PARA BİRİMİ','BEDEL','ÖDENEN','BAKİYE'],...lines.map(x=>[name,x.office,x.date,x.code,x.title,x.due,x.currency,x.charge,x.payment,x.balance])],'EKSTRE');
}