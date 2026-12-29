import {branchNames,isoToday,isDate,upper,round,CURRENCIES} from './domain.js';
import {amountLabel} from './agenda-model.js';
const costs={freight:'ARAÇ / TAŞIYICI',fuel:'YAKIT',toll:'YOL / FERİBOT',extra:'DİĞER'};
export function price(input){
 const entries=Object.keys(costs).map(k=>Number(input[k]??0));
 const margin=Number(input.margin);
 const cost=round(entries.reduce((s,n)=>s+n,0));
 if(entries.some(n=>!Number.isFinite(n)||n<0)||cost<=0||!Number.isFinite(margin)||margin<0||margin>=100)
   throw Error('POZİTİF MALİYET VE %0 İLE %100 ARASINDA BİR MARJ GİRİN. %100 GEÇERSİZDİR.');
 const amount=Math.ceil(cost*100/(1-margin/100)-1e-6)/100;
 if(amount>999999999)throw Error('TEKLİF TUTARI SİPARİŞ SINIRINI AŞIYOR.');
 return {amount,cost,profit:round(amount-cost)};
}
export function linkOrder(data,id,order){
 const quote=data.quotes?.find(x=>x.id===id);
 if(!quote||quote.orderId||quote.declined||quote.until<isoToday())throw Error('TEKLİF AKTİF DEĞİL.');
 if(['customerId','branch','currency','amount','origin','destination','type','weight'].some(k=>quote[k]!==order[k]))throw Error('SİPARİŞ BİLGİLERİ TEKLİFLE UYUŞMUYOR.');
 quote.orderId=order.id;
}
export function quotes({panel,data,branch,e,options,persist,orderFromQuote,companyId}){
 const rows=(data.quotes||[]).filter(x=>branch==='ALL'||x.branch===branch);
 const customers=data.customers.filter(c=>!c.archived);
 const branches=branchNames(data,true).filter(x=>branch==='ALL'||x===branch);
 const opt=(arr,v)=>options(arr.map(k=>[k,k==='TRY'?'TL':k]),v);
 const field=(k,title,type='text',attr='')=>`<label>${title}<input name="${k}" type="${type}" ${attr} required></label>`;
 const number=(k,label)=>field(k,label,'number','step=".01" min="0" max="999999999" value="0"');
 const summary=x=>x.orderId?'SİPARİŞ · '+data.orders.find(o=>o.id===x.orderId)?.code:x.declined?'REDDEDİLDİ':x.until<isoToday()?'SÜRESİ DOLDU':'BEKLİYOR';
 panel.innerHTML=`<div class="ac-calc">
 ${customers.length&&branches.length?`<form>
 <div class="ac-bar"><label>MÜŞTERİ<select name="customerId" required><option value="">MÜŞTERİ SEÇİN</option>${options(customers.map(c=>[c.id,c.name]))}</select></label>
 <label>ŞUBE<select name="branch">${opt(branches)}</select></label></div>
 <div class="ac-bar">${field('origin','YÜKLEME','text','maxlength="60"')}${field('destination','TESLİM','text','maxlength="60"')}</div>
 <div class="ac-bar"><label>YÜK TÜRÜ<select name="type">${opt(['KOMPLE','PARSİYEL'])}</select></label>
 ${field('weight','TON','number','min=".01" max="1000" step=".01"')}
 <label>PARA BİRİMİ<select name="currency">${opt(CURRENCIES)}</select></label></div>
 <div class="ac-bar">${Object.entries(costs).map(([k,title])=>number(k,title)).join('')}</div>
 <div class="ac-bar">${field('margin','HEDEF KÂR MARJI · %','number','min="0" max="99.99" step=".01" value="15"')}
 ${field('until','SON GEÇERLİLİK','date','min="'+isoToday()+'" value="'+isoToday()+'"')}</div>
 <label>MÜŞTERİYE NOT<input name="note" maxlength="300"></label>
 <strong id="bid-total"></strong><button class="primary">TEKLİFİ KAYDET</button></form>`:'<p>ÖNCE MÜŞTERİ VE ŞUBE KARTI EKLEYİN.</p>'}
 <section><h2>NAVLUN TEKLİFİ</h2><output aria-live="polite">MALİYETLERİ GİRİN.</output>
 <p>HEDEF MARJ SATIŞ FİYATININ YÜZDESİDİR. TÜM MALİYETLERİ SEÇİLEN PARA BİRİMİNDE GİRİN. VERGİ HESAPLANMAZ.</p>
 <p>TEKLİFLER FİNANSI ETKİLEMEZ. SİPARİŞ OLUŞTURULDUĞUNDA YALNIZCA SATIŞ TUTARI AKTARILIR.</p></section></div>
 <div class="ac-rows">${rows.map((x,i)=>`<article>
 <div><small>${e(x.code+' · '+x.branch)}</small>${e(x.customer)}</div>
 <div><small>${e(x.origin+' / '+x.destination)}</small>${amountLabel(x.amount,x.currency)}</div>
 <div><small>${e(x.until)}</small>${e(summary(x))}</div>
 <div class="ac-tools"><button data-bid="${i}">GÖR / PDF</button>
 ${summary(x)==='BEKLİYOR'?`<button data-convert="${i}">SİPARİŞE AKTAR</button><button data-decline="${i}">REDDET</button>`:''}
 </div></article>`).join('')}</div><div id="bid-print"></div>`;
 const form=panel.querySelector('form');
 if(form){
   const input=()=>Object.fromEntries(new FormData(form));
   const preview=panel.querySelector('output'),total=panel.querySelector('#bid-total');
   form.oninput=()=>{
     try{
       const x=input(),p=price(x),amt=v=>amountLabel(v,x.currency);
       total.textContent='TEKLİF · '+amt(p.amount);
       preview.textContent=amt(p.amount)+'\nMALİYET · '+amt(p.cost)+'\nHEDEF KÂR · '+amt(p.profit);
     }catch(err){preview.textContent=err.message;total.textContent=''}
   };
   form.onsubmit=ev=>{
     ev.preventDefault();
     try{
       const x=input(),p=price(x);
       const customer=customers.find(c=>c.id===x.customerId);
       if(!customer||!branches.includes(x.branch)||!x.origin.trim()||!x.destination.trim()||!isDate(x.until)||x.until<isoToday())throw Error('MÜŞTERİ, TARİH VE GÜZERGÂHI KONTROL EDİN.');
       const next=structuredClone(data);next.quotes??=[];
       const code='TF-'+String(next.quotes.length+1).padStart(4,'0');
       next.quotes.unshift({...x,...p,id:crypto.randomUUID(),code,date:isoToday(),customer:customer.name,
          origin:upper(x.origin.trim()),destination:upper(x.destination.trim()),note:upper(x.note.trim()),weight:+x.weight});
       persist(next,code+' · TEKLİF KAYDEDİLDİ.');
     }catch(err){total.textContent=err.message}
   };
 }
 panel.querySelectorAll('[data-convert]').forEach(btn=>btn.onclick=()=>orderFromQuote(rows[btn.dataset.convert]));
 panel.querySelectorAll('[data-decline]').forEach(btn=>btn.onclick=()=>{
   const x=rows[btn.dataset.decline];
   btn.textContent='REDDİ ONAYLA';
   btn.onclick=()=>{
     const next=structuredClone(data);
     next.quotes.find(q=>q.id===x.id).declined=true;
     persist(next,x.code+' · TEKLİF REDDEDİLDİ.');
   };
 });
 panel.querySelectorAll('[data-bid]').forEach(btn=>btn.onclick=()=>{
   const x=rows[btn.dataset.bid],paper=panel.querySelector('#bid-print');
   paper.innerHTML=`<section><h2>${e(data.letterhead?.title||('ÖRNEK FİRMA '+(companyId==='demo-a'?'A':'B')))}</h2>
     <p>ÖRNEK NAVLUN TEKLİFİ · ${e(x.code)} · ${e(x.date)}</p>
     <h2>${e(x.customer)}</h2>
     <p>${e(x.origin)} / ${e(x.destination)} · ${e(x.type)} · ${x.weight} TON</p>
     <strong>${amountLabel(x.amount,x.currency)} · VERGİ HARİÇ</strong>
     <p>SON GEÇERLİLİK · ${e(x.until)}</p><p>${e(x.note)}</p>
     <button class="primary">YAZDIR / PDF</button> <button>KAPAT</button></section>`;
   paper.querySelector('.primary').onclick=()=>window.print();
   paper.querySelector('button:last-child').onclick=()=>{paper.replaceChildren();btn.focus()};
   paper.querySelector('.primary').focus();paper.scrollIntoView({block:'center'});
 });
}