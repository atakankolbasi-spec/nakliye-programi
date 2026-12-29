import {storage as localStorage} from './bridge.js';
import {companyKey} from './dispatch.js';
import {trailers,selectDeck,arrange} from './load-model.js';
import {shipment} from './paper-model.js';

export const trialKey=(company,id)=>companyKey(company)+'.trial.'+id;
function address(company,id,trial=false){
 return './dorse.html?'+new URLSearchParams({firma:company,sefer:id,...(trial?{deneme:'1'}:{})});
}
function trials(company){
 const prefix=trialKey(company,'');
 return Object.keys(localStorage.keysForCloud()).filter(k=>k.startsWith(prefix)).map(k=>{
   const data=JSON.parse(localStorage.getItem(k));
   if(data.companyId!==company||k!==trialKey(company,data.trips[0].id))throw Error();
   return data.trips[0];
 }).sort((a,b)=>b.created-a.created);
}
export function loadingHub(data,trips,escape){
 const company=data.companyId;
 const route=t=>t.origin+' → '+t.destination;
 const model=Object.keys(trailers).map(k=>'<option>'+k+'</option>').join('');
 const card=(t,trial)=>`<a class="plan-link" href="${escape(address(company,t.id,trial))}">
 <span>${trial?'DENEME':'SEFER'} · ${escape(t.loadPlan?.trailer||t.model)}</span>
 <strong>${escape(t.code)}</strong><span>${escape(trial?t.summary:route(t))}</span><b>PLANI AÇ →</b></a>`;
 let saved;
 try{saved=trials(company).map(t=>card(t,true)).join('');}
 catch{saved='<p role="alert">DENEME KAYITLARI OKUNAMADI.</p>';}
 const field=(key,label,value,max)=>`<label>${label}<input type="number" min="1" max="${max}" required name="${key}" value="${value}"></label>`;
 return `<section class="load-hub">
 <div class="hub-launch">
 <div class="hub-controls"><div class="hub-tabs">
 <button type="button" aria-pressed="true">SEFERDEN AÇ</button>
 <button type="button" aria-pressed="false">SEFERSİZ DENEME</button></div>
 <form id="launch">
 <label id="tripChoice">SEFER<select name="trip">${trips.map(t=>`<option value="${escape(t.id)}" ${t.id==='t3'?'selected':''}>${escape(t.code+' · '+route(t))}</option>`).join('')||'<option value="">SEFER BULUNAMADI</option>'}</select></label>
 <fieldset hidden disabled><label>PLAN ADI<input name="title" maxlength="48" required value="DENEME 01"></label>
 ${field('pallets','PALET ADEDİ',12,500)}${field('kg','TOPLAM KG',7200,200000)}
 ${field('length','BOY · CM',120,1360)}${field('width','EN · CM',80,250)}${field('height','YÜKSEKLİK · CM',150,320)}
 </fieldset>
 <label>DORSE MODELİ<select name="model">${model}</select></label>
 <output></output><button class="primary">3B PLANI AÇ →</button>
 <div role="alert"></div></form></div></div>
 <h2>KAYITLI PLANLAR</h2><p>SEÇİLİ ŞUBENİN SEFERLERİ VE FİRMANIN SEFERSİZ DENEMELERİ · BU TARAYICIDA</p>
 <div class="hub-library">${(trips.filter(t=>t.loadPlan).map(t=>card(t,false)).join('')+saved)||'HENÜZ KAYITLI PLAN YOK.'}</div></section>`;
}

export function bindHub(company,trips){
 const form=document.querySelector('#launch'),f=form.elements;
 const tabs=document.querySelectorAll('.hub-tabs button'),fields=form.querySelector('fieldset');
 const current=()=>trips.find(t=>t.id===f.trip.value);
 const error=form.querySelector('[role=alert]');
 function update(){
   error.textContent='';
   const t=fields.hidden&&current();
   f.model.value=t?.loadPlan?.trailer||'TENTELİ DORSE';
   f.model.disabled=!!t?.loadPlan;
   form.querySelector('button').disabled=fields.hidden&&!t;
   form.querySelector('output').textContent=!fields.hidden?'DENEME AYRI KAYDEDİLİR. FİNANS VE SEFERLER ETKİLENMEZ.':t?.loadPlan?'KAYITLI PLAN AÇILACAK. DORSEYİ PLAN İÇİNDE DEĞİŞTİREBİLİRSİN.':'İLK YERLEŞİM OTOMATİK KAYDEDİLİR.';
 }
 tabs.forEach((tab,i)=>tab.onclick=()=>{
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(b===tab)));
   fields.disabled=fields.hidden=!i;
   document.querySelector('#tripChoice').hidden=!!i;
   update();
 });
 f.trip.onchange=update;
 update();
 form.onsubmit=event=>{
   event.preventDefault();
   const model=f.model.value;
   if(fields.hidden){
     const t=current();
     if(t)location.assign(address(company,t.id)+'&model='+encodeURIComponent(model));
     return;
   }
   const code=f.title.value.trim().toLocaleUpperCase('tr-TR');
   if(!code){error.textContent='PLAN ADI GİRİN.';return;}
   const id=crypto.randomUUID(),kg=Number(f.kg.value);
   const paper={stop:1};
   for(const key of ['length','width','height','pallets'])paper[key]=Number(f.namedItem(key).value);
   const route={origin:'SEFERSİZ',destination:'DENEME'};
   const t={id,code,model,created:Date.now(),summary:paper.pallets+' PALET · '+kg+' KG',...route,orderIds:['sample'],vehicleId:'demo'};
   const data={version:1,companyId:company,trips:[t],orders:[{id:'sample',code:'ÖRNEK YÜK',...route,weight:kg/1000,paper}],
     vehicles:[{id:'demo',capacity:24,trailer:'ÖRNEK DORSE'}],drivers:[],customers:[]};
   try{
     selectDeck(model);
     arrange(shipment(data,id));
     localStorage.setItem(trialKey(company,id),JSON.stringify(data));
     location.assign(address(company,id,true));
   }catch(err){error.textContent=err.name==='Error'?err.message:'DENEME KAYDEDİLEMEDİ. TARAYICI DEPOLAMASINI KONTROL EDİN.';}
 };
}