import {convert,isDate,round} from './domain.js';
import {amountLabel,days} from './agenda-model.js';

export function checkPlan(data,f){
 const orders=f.getAll('orderIds').map(id=>data.orders.find(x=>x.id===id)).filter(Boolean);
 const vehicle=data.vehicles.find(x=>x.id===f.get('vehicleId'));
 const driver=data.drivers.find(x=>x.id===f.get('driverId'));
 const date=f.get('date'),executor=f.get('executor'),owner=orders[0]?.branch;
 const weight=round(orders.reduce((a,x)=>a+x.weight,0)),currency=f.get('currency');
 const messages=[],facts=[];
 facts.push(['SİPARİŞ / TON',orders.length+' / '+weight.toLocaleString('tr-TR')]);
 if(vehicle){
   const left=round(vehicle.capacity-weight);
   facts.push([left<0?'KAPASİTE AŞIMI':'KALAN KAPASİTE',Math.abs(left).toLocaleString('tr-TR')+' TON']);
   if(left<0)messages.push('YÜK ARAÇ KAPASİTESİNİ AŞIYOR.');
 }
 if(isDate(date)){
   for(const [k,d] of [['MUAYENE',vehicle?.inspection],['SİGORTA',vehicle?.insurance],['EHLİYET',driver?.expiry],['SAĞLIK RAPORU',driver?.healthExpiry]]){
     if(!isDate(d))continue;
     const n=days(d,date);
     if(n<=30)messages.push(k+' · '+(n<0?'ÇIKIŞTA SÜRESİ GEÇMİŞ':n===0?'ÇIKIŞ GÜNÜ BİTİYOR':'ÇIKIŞTAN '+n+' GÜN SONRA BİTİYOR'));
   }
 }
 if(!owner)return {messages,facts};
 if(orders.some(x=>x.branch!==owner))return {messages:[...messages,'FARKLI ŞUBELERİN SİPARİŞLERİ BİRLEŞTİRİLEMEZ.'],facts};
 if(orders.length>1&&orders.some(o=>o.type==='KOMPLE'))messages.push('KOMPLE YÜK TEK BAŞINA TAŞINIR.');
 const cost=Number(f.get('cost')),transfer=Number(f.get('transfer'));
 if(!Number.isFinite(cost)||cost<0||!Number.isFinite(transfer)||transfer<0)return {messages,facts};
 const revenue=orders.reduce((a,x)=>a+convert(x.amount,x.currency,currency,x.rates),0);
 const amount=n=>amountLabel(n,currency);
 facts.push(['SİPARİŞ GELİRİ',amount(revenue)],['FİRMA KÂRI',amount(revenue-cost)]);
 if(revenue<cost)messages.push('GİDER GELİRİ AŞIYOR.');
 if(owner!==executor){
   if(!transfer)messages.push('İÇ TAŞIMA BEDELİNİ GİRİN.');
   else facts.push([owner+' · İŞİ ALAN',amount(revenue-transfer)],[executor+' · YÜRÜTEN',amount(transfer-cost)]);
 }
 return {messages,facts};
}
export function installPlanCheck(form,data,e){
 const block=document.createElement('div');
 block.className='wide plan-check';block.setAttribute('aria-live','polite');
 form.querySelector('.form-grid').append(block);
 const due=form.elements.namedItem('payDue');
 const render=()=>{
   const vehicle=data.vehicles.find(x=>x.id===form.elements.vehicleId.value);
   due.disabled=!vehicle?.carrierId;due.closest('label').hidden=due.disabled;
   const {messages,facts}=checkPlan(data,new FormData(form));
   block.innerHTML='<b>SEFER ÖNİZLEMESİ · SİPARİŞ KURLARIYLA</b><div>'+facts.map(([label,value])=>'<span>'+e(label)+'<strong>'+e(value)+'</strong></span>').join('')+'</div>'+messages.map(m=>'<p>'+e(m)+'</p>').join('');
 };
 form.addEventListener('input',render);
 form.addEventListener('change',render);
 render();
}