import {isoToday,upper,setStatus,setDelivery,deliveryStatus} from './domain.js';
import {addExpense} from './records.js';

const gorsel=v=>typeof v==='string'&&v.length<=850000&&/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(v);
export function companyKey(company){
  if(company==='demo-a')return 'nakliye.preview.v1';
  if(company==='demo-b')return 'nakliye.preview.v1.demo-b';
  throw Error('ÖRNEK FİRMA BULUNAMADI.');
}
export function driverURL(company,id){
  return './surucu.html?'+new URLSearchParams({firma:company,surucu:id});
}
export function sendMessage(data,t,from,body){
  const text=upper(body??'').trim();
  if(!text || text.length>400)throw Error('1–400 KARAKTERLİK MESAJ YAZIN.');
  const at=new Date().toISOString();
  (t.messages??=[]).push({at,from,text});
  data.activity.unshift({at,text:t.code+' · '+from+' MESAJI'});
}
export function assignment(data,t){
  const orders=t.orderIds.map(id=>data.orders.find(o=>o.id===id));
  const open=orders.filter(o=>deliveryStatus(data,o)!=='TESLİM EDİLDİ');
  const order=open[0];
  const field=t.field??{};
  const phase=t.status==='TESLİM EDİLDİ'?'done':t.status!=='YOLDA'?'ready':
    field.breaks?.at(-1)?.end===null?'pause':field.arrival===order?.id && order?'arrival':'road';
  return {phase,trips:[t],orders,order,open,breaks:field.breaks??[],finished:field.finished,
    driver:data.drivers.find(d=>d.id===t.driverId),vehicle:data.vehicles.find(v=>v.id===t.vehicleId),
    expenses:(data.expenses??[]).filter(x=>x.tripId===t.id && x.driverId===t.driverId),
    activity:field.events??[],photo:order?.proof?.photo,signature:order?.proof?.signature};
}
export function assignments(data,id){
  if(!data.drivers.some(d=>d.id===id&&!d.archived))throw Error('AKTİF SÜRÜCÜ BULUNAMADI.');
  return data.trips.filter(t=>t.driverId===id).reverse()
    .sort((a,b)=>Number(a.status==='TESLİM EDİLDİ')-Number(b.status==='TESLİM EDİLDİ'))
    .map(t=>assignment(data,t));
}
export function dispatch(data,driverId,tripId,action,value,now=Date.now()){
  const next=structuredClone(data);
  const t=next.trips.find(x=>x.id===tripId && x.driverId===driverId);
  if(!t||!next.drivers.some(d=>d.id===driverId&&!d.archived))throw Error('ATAMA BULUNAMADI.');
  const {phase,order,open}=assignment(next,t);
  if(action==='message'){sendMessage(next,t,'SÜRÜCÜ',value);return next;}
  const field=t.field??={};
  const breaks=field.breaks??=[];
  let text;
  if(action==='start'&&phase==='ready'){
    if(t.status==='PLANLANDI')setStatus(next,t.id,'YÜKLENİYOR');
    for(const o of open)if(deliveryStatus(next,o)==='BEKLİYOR')setDelivery(next,o.id,'YÜKLENDİ');
    setStatus(next,t.id,'YOLDA');
    text='SEFER BAŞLADI';
  }else if(action==='pause'&&phase==='road'){
    breaks.push({start:now,end:null});text='MOLA BAŞLADI';
  }else if(action==='resume'&&phase==='pause'){
    breaks.at(-1).end=now;text='YOLA DEVAM EDİLDİ';
  }else if(action==='arrive'&&phase==='road'&&order){
    if(deliveryStatus(next,order)==='BEKLİYOR')setDelivery(next,order.id,'YÜKLENDİ');
    field.arrival=order.id;text=order.code+' · TESLİMAT NOKTASINA VARILDI';
  }else if(action==='back'&&phase==='arrival'){
    field.arrival=null;text='YOLA DÖNÜLDÜ';
  }else if(['photo','signature'].includes(action)&&phase==='arrival'){
    if(!(action==='photo'&&value==='sample')&&!(typeof value==='string'&&value.length<=850000&&/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(value)))throw Error('GEÇERSİZ GÖRSEL.');
    (order.proof??={})[action]=value;
    text=order.code+(action==='photo'?' · CMR EKLENDİ':' · DENEME İMZASI EKLENDİ');
  }else if(action==='finish'&&phase==='arrival'){
    if(!order.proof?.photo||!order.proof?.signature)throw Error('ÖNCE CMR VE DENEME İMZASI EKLEYİN.');
    setDelivery(next,order.id,'TESLİM EDİLDİ');
    field.arrival=null;text=order.code+' · TESLİM EDİLDİ';
    if(open.length===1){setStatus(next,t.id,'TESLİM EDİLDİ');field.finished=now;}
  }else if(action==='expense'&&phase!=='done'){
    const receipt=value.receipt||undefined;
    if(receipt!==undefined&&!gorsel(receipt))throw Error('GEÇERSİZ GÖRSEL.');
    addExpense(next,{tripId:t.id,driverId,category:value.category,amount:Number(value.amount),
      currency:value.currency,date:isoToday(),rates:{...t.rates},notes:'SÜRÜCÜ · '+t.code,pending:true,...(receipt?{receipt}:{})});
    text=value.category+' · SÜRÜCÜ GİDERİ';
  }else throw Error('BU İŞLEM SEFER DURUMUNA UYGUN DEĞİL.');
  const event={at:new Date(now).toISOString(),text:t.code+' · '+text};
  (field.events??=[]).unshift(event);
  next.activity.unshift(event);
  return next;
}
export function conversation(t,esc){
  return (t.messages??[]).map(m=>`<div class="bubble"><b>${esc(m.from)} · ${new Date(m.at).toLocaleString('tr-TR')}</b>${esc(m.text)}</div>`).join('')||'<p>HENÜZ MESAJ YOK</p>';
}
