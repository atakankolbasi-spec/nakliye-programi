import {seed} from './data.js';
import {isoToday,sampleRates,setDelivery,setStatus} from './domain.js';
import {addExpense} from './records.js';

// Independent rehearsal. Never load or mutate the dispatcher workspace.
export function example(number=1048){
  const {trips:[trip],orders:[order]}=seed();
  trip.code='SF-'+number;
  trip.date=isoToday();
  trip.status='YÜKLENİYOR';
  return {trips:[trip],orders:[order],expenses:[],activity:[],phase:'ready',breaks:[]};
}
export function change(state,action,value,now=Date.now()){
  const next=structuredClone(state);
  const {phase,trips:[trip],orders:[order]}=next;
  const log=text=>next.activity.unshift({text,at:new Date(now).toISOString()});
  if(action==='start' && phase==='ready'){
    setStatus(next,trip.id,'YOLDA');
    next.phase='road';
    next.started=now;
  }else if(action==='pause' && phase==='road'){
    next.breaks.push({start:now});
    next.phase='pause';
    log('MOLA BAŞLADI');
  }else if(action==='resume' && phase==='pause'){
    next.breaks.at(-1).end=now;
    next.phase='road';
    log('MOLA BİTTİ');
  }else if(action==='arrive' && phase==='road'){
    next.phase='arrival';
    log('TESLİMAT NOKTASINA VARILDI');
  }else if(action==='back' && phase==='arrival'){
    next.phase='road';
    log('YOLA DÖNÜLDÜ');
  }else if(['photo','signature'].includes(action) && phase==='arrival'){
    if(value!=='sample' && !/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(value))throw Error('GÖRSEL GEÇERSİZ.');
    next[action]=value;
    log(action==='photo'?'CMR EKLENDİ':'DENEME İMZASI EKLENDİ');
  }else if(action==='finish' && phase==='arrival'){
    if(!next.photo || !next.signature)throw Error('ÖNCE CMR VE DENEME İMZASI EKLEYİN.');
    setDelivery(next,order.id,'TESLİM EDİLDİ');
    setStatus(next,trip.id,'TESLİM EDİLDİ');
    next.phase='done';
    next.finished=now;
  }else if(action==='expense' && phase!=='done'){
    addExpense(next,{tripId:trip.id,category:value.category,amount:Number(value.amount),currency:value.currency,date:isoToday(),rates:{...sampleRates},notes:''});
    log(value.category+' GİDERİ EKLENDİ');
  }else throw Error('BU İŞLEM ŞU ANDA YAPILAMAZ.');
  return next;
}
