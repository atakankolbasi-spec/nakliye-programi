import { upper, money, branchNames, CURRENCIES, convert, round, isDate } from './domain.js';

export const CARD_TYPES = ['customers','carriers','vehicles','drivers','branches'];
export const EXPENSE_TYPES = ['YAKIT','YOL / GEÇİŞ','HARCIRAH','KONAKLAMA','BAKIM','DİĞER'];
const fail = message => { throw new Error(message); };
const positive = n => Number.isFinite(n) && n>0;
function validRates(rates) { if(!CURRENCIES.every(c=>positive(rates?.[c])) || rates.TRY!==1)fail('GEÇERLİ İŞLEM KURLARINI GİRİN.'); }
function activeTrip(data,field,id) { return data.trips.some(t=>t[field]===id && t.status!=='TESLİM EDİLDİ'); }
export function upsertCard(data,type,id,input) {
  if(!CARD_TYPES.includes(type))fail('GEÇERSİZ KART TÜRÜ.');
  const existing=id?data[type].find(x=>x.id===id):null;
  if(id&&!existing)fail('KART BULUNAMADI.');
  if(existing?.archived)fail('ÖNCE KARTI ARŞİVDEN ÇIKARIN.');
  const card={...existing,...input,id:existing?.id??crypto.randomUUID(),archived:false};
  const textFields={customers:['name','city','kind'],carriers:['name','city','terms','bank','iban'],vehicles:['plate','trailer','branch'],drivers:['name','branch','licence'],branches:['name','city']}[type];
  for(const key of textFields){card[key]=upper(card[key]).trim();if(key!=='iban'&&key!=='bank'&&key!=='trailer'&&!card[key])fail('ZORUNLU ALANLARI TAMAMLAYIN.');if(card[key].length>150)fail('ALANLAR 150 KARAKTERİ AŞAMAZ.');}
  const uniqueKey=type==='vehicles'?'plate':'name';
  if(type!=='drivers'&&data[type].some(x=>x.id!==card.id&&x[uniqueKey]===card[uniqueKey]))fail('BU KART ZATEN KAYITLI.');
  if(['vehicles','drivers'].includes(type)){
    if(!branchNames(data,true).includes(card.branch))fail('AKTİF ŞUBE SEÇİN.');
    card.carrierId=card.carrierId||null;
    if(card.carrierId&&!data.carriers.some(c=>c.id===card.carrierId&&!c.archived))fail('AKTİF TAŞIYICI SEÇİN.');
    const field=type==='vehicles'?'vehicleId':'driverId';
    if(existing && activeTrip(data,field,id) && (existing.carrierId!==card.carrierId||existing.branch!==card.branch))fail('SEFERDEKİ KAYDIN ŞUBESİ VE TAŞIYICISI DEĞİŞTİRİLEMEZ.');
  }
  if(type==='vehicles'){
    if(!positive(card.capacity)||card.capacity>1000)fail('ARAÇ KAPASİTESİNİ KONTROL EDİN.');
    if(!isDate(card.inspection)||!isDate(card.insurance))fail('MUAYENE VE SİGORTA TARİHLERİNİ GİRİN.');
    card.driverId=card.driverId||null;
    if(card.driverId){
      const driver=data.drivers.find(d=>d.id===card.driverId&&!d.archived);
      if(!driver)fail('AKTİF SÜRÜCÜ SEÇİN.');
      if((driver.carrierId||null)!==card.carrierId)fail('SÜRÜCÜ ARAÇLA AYNI KAYNAKTAN OLMALI.');
      for(const v of data.vehicles)if(v.id!==card.id&&v.driverId===card.driverId)v.driverId=null;
    }
    if(existing&&activeTrip(data,'vehicleId',id)){
      const trip=data.trips.find(t=>t.vehicleId===id&&t.status!=='TESLİM EDİLDİ');
      const weight=trip.orderIds.reduce((s,id)=>s+data.orders.find(o=>o.id===id).weight,0);
      if(card.capacity<weight)fail('KAPASİTE MEVCUT SEFERDEKİ YÜKTEN AZ OLAMAZ.');
    }
  }
  if(type==='drivers'&&(!isDate(card.expiry)||!isDate(card.healthExpiry)))fail('EHLİYET VE SAĞLIK RAPORU TARİHLERİNİ GİRİN.');
  if(type==='customers'){
    card.addresses=(input.addresses??existing?.addresses??[]).map(s=>upper(s).trim()).filter(Boolean);
    if(card.addresses.length>20||card.addresses.some(a=>a.length>400))fail('EN FAZLA 20 ADRES EKLENEBİLİR; HER ADRES 400 KARAKTERİ AŞAMAZ.');
  }
  if(type==='branches'&&existing&&existing.name!==card.name){
    for(const key of ['orders','vehicles','drivers','expenses','payments','quotes'])for(const row of data[key]??[])if(row.branch===existing.name)row.branch=card.name;
    for(const trip of data.trips)for(const field of ['owner','executor'])if(trip[field]===existing.name)trip[field]=card.name;
  }
  if(existing)data[type][data[type].indexOf(existing)]=card;else data[type].push(card);
  return card;
}
export function archiveCard(data,type,id,archived=true) {
  if(!CARD_TYPES.includes(type))fail('GEÇERSİZ KART TÜRÜ.');
  const card=data[type].find(x=>x.id===id);if(!card)fail('KART BULUNAMADI.');
  if(archived){
    if(type==='vehicles'&&activeTrip(data,'vehicleId',id))fail('SEFERDEKİ ARAÇ ARŞİVLENEMEZ.');
    if(type==='drivers'&&activeTrip(data,'driverId',id))fail('SEFERDEKİ SÜRÜCÜ ARŞİVLENEMEZ.');
    if(type==='drivers')for(const v of data.vehicles)if(v.driverId===id)v.driverId=null;
    if(type==='carriers'&&data.trips.some(t=>t.status!=='TESLİM EDİLDİ'&&data.vehicles.find(v=>v.id===t.vehicleId)?.carrierId===id))fail('AKTİF SEFERİ OLAN TAŞIYICI ARŞİVLENEMEZ.');
    if(type==='branches'){
      if(branchNames(data,true).length<=1)fail('EN AZ BİR AKTİF ŞUBE KALMALI.');
      if(data.trips.some(t=>t.status!=='TESLİM EDİLDİ'&&(t.owner===card.name||t.executor===card.name)) || ['vehicles','drivers'].some(k=>data[k].some(x=>!x.archived&&x.branch===card.name)) || data.orders.some(o=>o.branch===card.name&&!data.trips.some(t=>t.orderIds.includes(o.id))))fail('ŞUBENİN AKTİF KAYITLARI VAR. ÖNCE BU KAYITLARI DÜZENLEYİN.');
    }
  }
  card.archived=archived;
  return card;
}
export function addExpense(data,input) {
  const trip=data.trips.find(t=>t.id===input.tripId);if(!trip)fail('SEFER SEÇİN.');
  if(!positive(input.amount)||!CURRENCIES.includes(input.currency)||!EXPENSE_TYPES.includes(input.category)||!isDate(input.date))fail('GİDER BİLGİLERİNİ KONTROL EDİN.');
  validRates(input.rates);
  const expense={...input,id:crypto.randomUUID(),branch:trip.executor,notes:upper(input.notes).slice(0,500)};
  data.expenses??=[];data.expenses.push(expense);return expense;
}
export function recordPayment(data,input) {
  const side=input.side;const row=side==='customer'?data.orders.find(o=>o.id===input.referenceId):side==='carrier'?data.trips.find(t=>t.id===input.referenceId):null;
  if(!row)fail('HESAP KAYDI BULUNAMADI.');
  if(side==='carrier'&&!data.vehicles.find(v=>v.id===row.vehicleId)?.carrierId)fail('BU SEFER DIŞ TAŞIYICIYA AİT DEĞİL.');
  const total=side==='customer'?row.amount:row.cost;
  if(!positive(input.amount)||round(input.amount)>round(total-(row.paid??0)))fail('TUTAR KALAN BAKİYEYİ AŞAMAZ.');
  if(!isDate(input.date)||!['BANKA','NAKİT','DİĞER'].includes(input.method))fail('TARİH VE ÖDEME YÖNTEMİ SEÇİN.');
  row.paid=round((row.paid??0)+input.amount);
  const payment={...input,id:crypto.randomUUID(),currency:row.currency,branch:side==='customer'?row.branch:row.executor,amount:round(input.amount)};
  data.payments??=[];data.payments.push(payment);return payment;
}
// Sürücünün girdiği gideri merkez onaylar ya da reddeder. Reddedilen gider silinmez, hesaba katılmaz.
export function decideExpense(data,id,ok) {
  const x=(data.expenses??[]).find(x=>x.id===id&&x.pending);
  if(!x)fail('ONAY BEKLEYEN GİDER BULUNAMADI.');
  x.pending=false;if(!ok)x.rejected=true;
  data.activity.unshift({at:new Date().toISOString(),text:`${x.category} · ${money(x.amount,x.currency)} SÜRÜCÜ GİDERİ ${ok?'ONAYLANDI':'REDDEDİLDİ'}`});
  return x;
}
export function totalTripCost(data,trip,target='TRY',rates=null) {
  return convert(trip.cost,trip.currency,target,rates??trip.rates)+(data.expenses??[]).filter(x=>x.tripId===trip.id&&!x.rejected).reduce((sum,x)=>sum+convert(x.amount,x.currency,target,rates??x.rates),0);
}
export function carrierBalance(data,id) {
  const balances={TRY:0,EUR:0,USD:0};
  for(const trip of data.trips)if(data.vehicles.find(v=>v.id===trip.vehicleId)?.carrierId===id)balances[trip.currency]+=trip.cost-(trip.paid??0);
  return Object.fromEntries(Object.entries(balances).map(([k,v])=>[k,round(v)]));
}
