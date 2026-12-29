import {upper} from './domain.js';

export const fields={
 sender:'GÖNDERİCİ',senderAddress:'GÖNDERİCİ ADRESİ',receiver:'ALICI',receiverAddress:'ALICI ADRESİ',
 loading:'YÜKLEME NOKTASI',unloading:'TESLİM NOKTASI',stop:'BOŞALTMA SIRASI',goods:'MALIN CİNSİ',
 packing:'AMBALAJ TÜRÜ',marks:'İŞARET / NUMARA',pallets:'PALET ADEDİ',length:'PALET BOYU / CM',
 width:'PALET ENİ / CM',height:'YÜKLÜ YÜKSEKLİK / CM',documents:'EKLİ BELGELER',tariff:'GTİP',
 instructions:'GÖNDERİCİ TALİMATLARI',payment:'NAVLUN ÖDEMESİ',cod:'KAPIDA TAHSİLAT',
 agreement:'ÖZEL ANLAŞMALAR',successor:'SONRAKİ TAŞIYICILAR',reserve:'TAŞIYICI ÇEKİNCELERİ',
 issue:'DÜZENLEME YERİ',issueDate:'DÜZENLEME TARİHİ',pickup:'YÜKLEME TARİHİ'
};
export const numeric=['stop','pallets','length','width','height'];
export const dates=['pickup','issueDate'];
export const companyName=id=>id==='demo-a'?'ÖRNEK FİRMA A':'ÖRNEK FİRMA B';
export function shipment(data,id){
 const t=data.trips.find(x=>x.id===id);
 if(!t?.orderIds.length)throw Error('SEFER BULUNAMADI.');
 const vehicle=data.vehicles.find(v=>v.id===t.vehicleId);
 const company=data.letterhead?.title||companyName(data.companyId);
 const carrier=vehicle?.carrierId?data.carriers.find(x=>x.id===vehicle.carrierId)?.name:company;
 const code=t.code.replace(/^SF-/,'');
 const rows=t.orderIds.map((oid,i)=>{
   const o=data.orders.find(x=>x.id===oid);
   if(!o)throw Error('SİPARİŞ BULUNAMADI.');
   const customer=data.customers.find(c=>c.id===o.customerId);
   const p={...o.paper};
   if(customer?.kind==='GÖNDERİCİ')p.sender ||= customer.name;
   if(customer?.kind==='ALICI')p.receiver ||= customer.name;
   if(t.orderIds.length===1)p.stop=1;
   const {pallets,length,width,height}=p;
   const area=pallets&&length&&width?pallets*length*width/10000:null;
   return {o,p,customer:customer?.name,seq:String(i+1).padStart(2,'0'),cmr:code+'-'+String(i+1).padStart(2,'0'),
     kg:Math.round(o.weight*1000),pallets:pallets||null,volume:area&&height?area*height/100:null,ldm:area?area/2.4:null};
 });
 const sum=k=>rows.some(r=>r[k]==null)?null:rows.reduce((s,r)=>s+r[k],0);
 return {t,company,carrier,vehicle,carrierAddress:vehicle?.carrierId?t.paperAddress:data.letterhead?.address,
   driver:data.drivers.find(d=>d.id===t.driverId)?.name,rows,ll:'LL-'+code,
   totals:{kg:sum('kg'),pallets:sum('pallets'),volume:sum('volume'),ldm:sum('ldm')}};
}
export function updatePapers(source,id,form){
 const data=structuredClone(source);
 const {rows,t,vehicle}=shipment(data,id);
 const read=key=>upper(form.get(key)??'').trim().slice(0,140);
 data.letterhead={title:read('title'),address:read('address')};
 if(vehicle?.carrierId)t.paperAddress=read('carrierAddress');
 const stops=new Set();
 rows.forEach(({o},i)=>{
   const paper={};
   for(const k in fields){
     const v=read(i+'-'+k);
     if(!v)continue;
     if(numeric.includes(k)){
       const n=Number(v);
       if(!Number.isInteger(n)||n<1||n>(k==='stop'?rows.length:9999))throw Error('SAYISAL ALANLARI KONTROL EDİN.');
       if(k==='stop'&&stops.has(n))throw Error('AYNI BOŞALTMA SIRASI İKİ KEZ GİRİLDİ.');
       if(k==='stop')stops.add(n);
       paper[k]=n;
     }else paper[k]=v;
   }
   o.paper=paper;
 });
 data.activity.unshift({at:new Date().toISOString(),text:t.code+' · EVRAK BİLGİLERİ GÜNCELLENDİ'});
 return data;
}
