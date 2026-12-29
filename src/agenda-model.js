import {isDate,isoToday,round,tripRevenue,convert,upper} from './domain.js';
import {addExpense,totalTripCost} from './records.js';

const fail=message=>{throw Error(message)};
export const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
export const amountLabel=(n,c)=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:c,minimumFractionDigits:2}).format(n);
export const ownTrips=(data,branch)=>data.trips.filter(t=>branch==='ALL'||t.executor===branch);
export function schedule(data,branch='ALL',today=isoToday()){
 const list=[];
 function add(type,id,label,title,office,date,balance,currency){
   if(branch!=='ALL'&&branch!==office)return;
   const left=isDate(date)?days(date,today):null;
   list.push({type,id,label,title,office,date:left===null?'':date,left,balance,currency,
     state:left===null?'TARİH YOK':left<0?-left+' GÜN GEÇTİ':left===0?'BUGÜN':left+' GÜN KALDI'});
 }
 for(const [type,fields] of [['vehicles',{inspection:'MUAYENE',insurance:'SİGORTA'}],['drivers',{expiry:'EHLİYET',healthExpiry:'SAĞLIK RAPORU'}]]){
   for(const item of data[type])if(!item.archived)for(const [field,label] of Object.entries(fields))
     add(type,item.id,label,item.plate||item.name,item.branch,item[field]);
 }
 for(const o of data.orders){
   const remaining=round(o.amount-(o.paid||0));
   if(remaining>0)add('customer',o.id,'TAHSİLAT',o.code+' · '+(data.customers.find(x=>x.id===o.customerId)?.name||'MÜŞTERİ'),o.branch,o.due,remaining,o.currency);
 }
 for(const t of data.trips){
   const carrier=data.vehicles.find(x=>x.id===t.vehicleId)?.carrierId;
   const remaining=round(t.cost-(t.paid||0));
   if(carrier&&remaining>0)add('carrier',t.id,'ÖDEME',t.code+' · '+(data.carriers.find(x=>x.id===carrier)?.name||'TAŞIYICI'),t.executor,t.payDue,remaining,t.currency);
 }
 return list.sort((a,b)=>(a.left??Infinity)-(b.left??Infinity));
}
export function estimate(data,trip,input){
 const n=(key,limit=1e8)=>{
   const v=Number(input[key]);
   if(!(v>0&&v<=limit))fail('MİKTAR, ORAN VE BİRİM FİYATI KONTROL EDİN.');
   return v;
 };
 const {method,currency,rates}=input;
 if(!trip||!['TRY','EUR','USD'].includes(currency)||!rates||rates.TRY!==1||![rates.EUR,rates.USD].every(x=>Number.isFinite(x)&&x>0))fail('SEFERİ VE İŞLEM KURLARINI KONTROL EDİN.');
 let amount,basis,unit;
 const fmt=v=>v.toLocaleString('tr-TR',{maximumFractionDigits:4});
 if(method==='YAKIT'){
   const distance=n('distance',1000000),litres=distance*n('consumption',300)/100;
   amount=litres*n('price');
   basis=fmt(distance)+' KM · '+fmt(litres)+' L × '+fmt(+input.price);
   unit='YAKIT';
 }else{
   if(!['KM','SAAT','YÜZDE'].includes(method))fail('HAKEDİŞ YÖNTEMİ SEÇİN.');
   if(!data.drivers.some(d=>d.id===trip.driverId))fail('SÜRÜCÜ BULUNAMADI.');
   if((data.expenses||[]).some(x=>x.tripId===trip.id&&x.wage))fail('BU SEFERİN HAKEDİŞİ KAYITLI.');
   if(method==='YÜZDE'){
     const revenue=tripRevenue(data,trip,currency);
     amount=revenue*n('percent',100)/100;
     basis=amountLabel(revenue,currency)+' × %'+fmt(+input.percent);
   }else{
     amount=n('quantity',1000000)*n('price');
     basis=fmt(+input.quantity)+' '+method+' × '+fmt(+input.price);
   }
   unit='SÜRÜCÜ HAKEDİŞİ';
 }
 if(!Number.isFinite(amount)||round(amount)<=0||amount>1e12)fail('HESAPLANAN TUTARI KONTROL EDİN.');
 return {amount:round(amount),basis,unit};
}
export function commitEstimate(data,tripId,input){
 const trip=data.trips.find(t=>t.id===tripId);
 const {amount,basis,unit}=estimate(data,trip,input);
 const wage=input.method!=='YAKIT';
 const notes=upper([wage?unit+' · '+data.drivers.find(d=>d.id===trip.driverId).name:'YAKIT PLANI',basis,input.notes].filter(Boolean).join(' · '));
 return addExpense(data,{tripId,date:input.date,currency:input.currency,rates:input.rates,amount,notes,
   category:wage?'DİĞER':'YAKIT',...(wage?{wage:{driverId:trip.driverId,method:input.method}}:{fuelPlan:true})});
}
export function performance(data,branch,currency,group,period){
 const rows=new Map();
 for(const t of ownTrips(data,branch)){
   if(period&&period!=='ALL'&&!t.date.startsWith(period))continue;
   const vehicle=data.vehicles.find(v=>v.id===t.vehicleId);
   const groups={
     drivers:[t.driverId,data.drivers.find(d=>d.id===t.driverId)?.name],
     vehicles:[t.vehicleId,vehicle?.plate],
     routes:[JSON.stringify([t.origin,t.destination]),t.origin+' / '+t.destination],
     lanes:[t.international,t.international?'ULUSLARARASI':'YURT İÇİ'],
     source:[vehicle?.carrierId||'own',vehicle?.carrierId?data.carriers.find(c=>c.id===vehicle.carrierId)?.name:'ÖZMAL']
   };
   const [k,title]=groups[group];
   const row=rows.get(k)||{title:title||'KAYIT YOK',count:0,done:0,revenue:0,cost:0,wage:0};
   row.count++;row.done+=Number(t.status==='TESLİM EDİLDİ');
   row.revenue+=branch!=='ALL'&&t.owner!==t.executor?convert(t.transfer,t.currency,currency,t.rates):tripRevenue(data,t,currency);
   row.cost+=totalTripCost(data,t,currency);
   for(const x of data.expenses||[])if(x.wage&&x.tripId===t.id)row.wage+=convert(x.amount,x.currency,currency,x.rates);
   rows.set(k,row);
 }
 return [...rows.values()].map(x=>({...x,profit:round(x.revenue-x.cost)})).sort((a,b)=>b.profit-a.profit);
}
export function calendarFile(rows,company){
 const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const safe=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,c=>'\\'+c);
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NAKLIYE//AJANDA//TR'];
 for(const x of rows)if(x.date)lines.push('BEGIN:VEVENT','DTSTAMP:'+stamp,
   'UID:'+safe(company+'-'+x.id+'-'+x.label.replaceAll(' ','-'))+'@nakliye.local',
   'DTSTART;VALUE=DATE:'+x.date.replaceAll('-',''),'SUMMARY:'+safe(x.label+' · '+x.title),
   'DESCRIPTION:'+safe(x.office+(x.balance?' · '+amountLabel(x.balance,x.currency):'')),'END:VEVENT');
 lines.push('END:VCALENDAR');
 return lines.map(line=>{
   let out='',n=0;
   for(const c of line){
     const size=new TextEncoder().encode(c).length;
     if(n+size>74){out+='\r\n ';n=1}
     out+=c;n+=size;
   }
   return out;
 }).join('\r\n')+'\r\n';
}
export function cashSummary(rows){
 return ['TRY','EUR','USD'].map(currency=>{
   let incoming=0,outgoing=0,undated=0;
   for(const x of rows)if(x.currency===currency){
     if(!x.date){undated+=x.balance;continue}
     if(x.type==='customer')incoming+=x.balance;
     if(x.type==='carrier')outgoing+=x.balance;
   }
   return {currency,incoming:round(incoming),outgoing:round(outgoing),net:round(incoming-outgoing),undated:round(undated)};
 }).filter(x=>x.incoming||x.outgoing||x.undated);
}
