import {round} from './domain.js';

export function elapsed(start,end){
 const minutes=(Date.parse(end)-Date.parse(start))/60000;
 if(!Number.isFinite(minutes)||minutes<0)throw Error('GİRİŞ VE ÇIKIŞ ZAMANLARINI KONTROL EDİN.');
 return Math.round(minutes);
}
export function allocation({count,length,width,height,weight,capacity}){
 if(![count,length,width,height,weight,capacity].every(v=>Number.isFinite(v)&&v>0)||count>500||!Number.isInteger(count)||length>1360||width>248||height>300)
   throw Error('YÜK ADEDİ VE ÖLÇÜLERİ KONTROL EDİN. SINIR 500 ADET.');
 const across=Math.floor(248/width);
 const n=Math.min(Math.floor(1360/length)*across,Math.floor(capacity/weight));
 if(!n)throw Error('TEK PARÇA KAPASİTEYİ AŞIYOR.');
 const loads=[];
 for(let left=count;left;){
   const size=Math.min(left,n),rows=Math.ceil(size/across),offset=(1360-rows*length)/2;
   let massLeft=0,moment=0;
   const items=[];
   for(let i=0;i<size;i++){
     const row=Math.floor(i/across),columns=Math.min(across,size-row*across);
     const x=offset+row*length,y=(248-columns*width)/2+(i%across)*width;
     items.push({x,y,length,width,height});
     massLeft+=Math.max(0,Math.min(1,(124-y)/width))*weight;
     moment+=(x+length/2)*weight;
   }
   loads.push({items,total:round(size*weight),left:round(massLeft),right:round(size*weight-massLeft),center:round(moment/(size*weight))});
   left-=size;
 }
 return loads;
}
export function fleetStats(rows){
 const events=rows.filter(x=>x.kind==='YAKIT').sort((a,b)=>a.km-b.km);
 const distance=events.length>1?events.at(-1).km-events[0].km:0;
 const cost=rows.reduce((s,x)=>s+x.amount,0);
 const fuel=events.slice(1).reduce((s,x)=>s+x.litres,0);
 return {cost:round(cost),distance,average:distance?round(100*fuel/distance):null,
   perKm:distance?round((cost-events[0].amount)/distance):null};
}
export function customerResult(data,customerId,currency,convert,totalTripCost){
 let revenue=0,cost=0;
 for(const t of data.trips){
   const orders=data.orders.filter(o=>t.orderIds.includes(o.id));
   const selected=orders.filter(x=>x.customerId===customerId);
   if(!selected.length)continue;
   const mass=items=>items.reduce((s,x)=>s+x.weight,0);
   revenue+=selected.reduce((s,o)=>s+convert(o.amount,o.currency,currency,o.rates),0);
   cost+=totalTripCost(data,t,currency)*mass(selected)/mass(orders);
 }
 return [revenue,cost,revenue-cost].map(round);
}