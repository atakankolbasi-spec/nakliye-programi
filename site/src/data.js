import { isoToday, sampleRates } from './domain.js';
export function seed(companyId = 'demo-a') {
  const today = isoToday(); const month = today.slice(0,7); const lastDay=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate(); const date = day => `${month}-${String(Math.min(day,lastDay)).padStart(2,'0')}`;
  const orders = [
    ['o1','SP-2001','c1','İSTANBUL','İSTANBUL','BERLİN',28000,'EUR',10000,18],
    ['o2','SP-2002','c2','İZMİR','İZMİR','BURSA',240000,'TRY',60000,8],
    ['o3','SP-2003','c3','İZMİR','MANİSA','BURSA',180000,'TRY',120000,5],
    ['o4','SP-2004','c1','ANKARA','ANKARA','ROTTERDAM',18000,'EUR',9000,9],
    ['o5','SP-2005','c4','ANKARA','ESKİŞEHİR','ROTTERDAM',14000,'EUR',8000,7],
    ['o6','SP-2006','c4','MERSİN','MERSİN','KONYA',350000,'TRY',300000,20],
    ['o7','SP-2007','c2','İSTANBUL','İSTANBUL','İZMİR',170000,'TRY',0,6],
    ['o8','SP-2008','c3','İSTANBUL','GEBZE','İZMİR',130000,'TRY',50000,4],
    ['o9','SP-2009','c4','ANKARA','ANKARA','MÜNİH',12000,'EUR',0,12],
  ].map(([id,code,customerId,branch,origin,destination,amount,currency,paid,weight],i) => ({id,code,customerId,branch,origin,destination,amount,currency,paid,weight,type:[1,2,3,4,6,7].includes(i)?'PARSİYEL':'KOMPLE',date:date(3+i),due:i<3?date(12):date(28),rates:{...sampleRates},notes:''}));
  // Explicit example consignments. Do not backfill existing records with invented values.
  const samples=[
    ['KUZEY DIŞ TİCARET','NORD STOFF','PAMUKLU KUMAŞ',24],
    ['EGE ENDÜSTRİ','MARMARA ÖRNEK','YEDEK PARÇA',12],
    ['ROTA OTOMOTİV','BURSA ÖRNEK','METAL BAĞLANTI',8],
    ['KUZEY DIŞ TİCARET','DELTA ÖRNEK','TEKSTİL ÜRÜNÜ',14],
    ['AKDENİZ GIDA','LİMAN ÖRNEK','KURU GIDA',10],
    ['AKDENİZ GIDA','KONYA ÖRNEK','KURU GIDA',26],
  ];
  samples.forEach(([sender,receiver,goods,pallets],i)=>{
    const o=orders[i];
    o.paper={sender,receiver,goods,pallets,length:120,width:80,height:125,
      senderAddress:'ÖRNEK CAD. 1 • '+o.origin,receiverAddress:'ÖRNEK CAD. 2 • '+o.destination,
      loading:'DEPO 03',unloading:'KAPI 02',documents:'ÖRNEK ÇEKİ LİSTESİ • '+o.code,
      payment:'GÖNDERİCİ ÖDER',marks:o.code,packing:'EUR PALET',stop:[1,2,1,2,1,1][i]};
  });
  const workspace = {
    version: 1,
    companyId,
    branches: ['İSTANBUL','ANKARA','İZMİR','MERSİN'].map((name,i)=>({id:`b${i+1}`,name,city:name,archived:false})),
    routeDetails:[{order:'o4',side:1,site:'ÖRNEK LİMAN DEPOSU',address:'DEMOHAVEN 24',postal:'3000 AA',country:'HOLLANDA',gate:'B KAPISI',dock:'04',appointment:'14:00 – 15:00',hours:'08:00 – 18:00',note:'B KAPISINDAN GİR, SAĞA DÖN.',contact:'ÖRNEK DEPO SORUMLUSU'}],
    expenses: [],
    payments: [],
    customers:[{id:'c1',name:'KUZEY DIŞ TİCARET',city:'İSTANBUL',kind:'GÖNDERİCİ / ALICI'},{id:'c2',name:'EGE ENDÜSTRİ',city:'İZMİR',kind:'GÖNDERİCİ'},{id:'c3',name:'ROTA OTOMOTİV',city:'BURSA',kind:'GÖNDERİCİ / ALICI'},{id:'c4',name:'AKDENİZ GIDA',city:'MERSİN',kind:'GÖNDERİCİ'}],
    carriers:[{id:'k1',name:'BATI TAŞIMACILIK',city:'İZMİR',terms:'30 GÜN',bank:'ÖRNEK BANKA',iban:'ÖRNEK — GERÇEK HESAP DEĞİLDİR'},{id:'k2',name:'GÜNEY NAKLİYAT',city:'MERSİN',terms:'15 GÜN',bank:'ÖRNEK BANKA',iban:'ÖRNEK — GERÇEK HESAP DEĞİLDİR'}],
    vehicles:[{id:'v1',plate:'34 NKS 248',trailer:'34 DRS 812',branch:'ANKARA',carrierId:null,capacity:24,inspection:date(28)},{id:'v2',plate:'35 RTA 162',trailer:'35 DRS 410',branch:'İZMİR',carrierId:'k1',capacity:24,inspection:date(29)},{id:'v3',plate:'06 LJT 520',trailer:'06 DRS 723',branch:'ANKARA',carrierId:null,capacity:24,inspection:`${Number(month.slice(0,4))+1}-03-10`},{id:'v4',plate:'33 TRN 418',trailer:'33 DRS 240',branch:'MERSİN',carrierId:'k2',capacity:24,inspection:date(29)},{id:'v5',plate:'34 NKS 360',trailer:'34 DRS 906',branch:'İSTANBUL',carrierId:null,capacity:24,inspection:date(30)},{id:'v6',plate:'06 LJT 702',trailer:'06 DRS 883',branch:'ANKARA',carrierId:null,capacity:24,inspection:date(30)}],
    drivers:[{id:'d1',name:'SÜRÜCÜ A',branch:'ANKARA',carrierId:null,licence:'CE',expiry:date(28)},{id:'d2',name:'SÜRÜCÜ B',branch:'İZMİR',carrierId:'k1',licence:'CE',expiry:date(29)},{id:'d3',name:'SÜRÜCÜ C',branch:'ANKARA',carrierId:null,licence:'CE',expiry:date(30)},{id:'d4',name:'SÜRÜCÜ D',branch:'MERSİN',carrierId:'k2',licence:'CE',expiry:date(30)},{id:'d5',name:'SÜRÜCÜ E',branch:'İSTANBUL',carrierId:null,licence:'CE',expiry:date(30)},{id:'d6',name:'SÜRÜCÜ F',branch:'ANKARA',carrierId:null,licence:'CE',expiry:date(30)}],
    orders,
    trips:[
      {id:'t1',code:'SF-1048',orderIds:['o1'],owner:'İSTANBUL',executor:'ANKARA',origin:'İSTANBUL',destination:'BERLİN',vehicleId:'v1',driverId:'d1',status:'YOLDA',international:true,cost:17000,transfer:22000,currency:'EUR',date:date(4),rates:{...sampleRates}},
      {id:'t2',code:'SF-1049',orderIds:['o2','o3'],owner:'İZMİR',executor:'İZMİR',origin:'İZMİR',destination:'BURSA',vehicleId:'v2',driverId:'d2',status:'YÜKLENİYOR',international:false,cost:280000,transfer:0,currency:'TRY',date:date(6),rates:{...sampleRates}},
      {id:'t3',code:'SF-1050',orderIds:['o4','o5'],owner:'ANKARA',executor:'ANKARA',origin:'ANKARA',destination:'ROTTERDAM',vehicleId:'v3',driverId:'d3',status:'YOLDA',international:true,cost:21000,transfer:0,currency:'EUR',date:date(7),rates:{...sampleRates}},
      {id:'t4',code:'SF-1051',orderIds:['o6'],owner:'MERSİN',executor:'MERSİN',origin:'MERSİN',destination:'KONYA',vehicleId:'v4',driverId:'d4',status:'TESLİM EDİLDİ',international:false,cost:230000,transfer:0,currency:'TRY',date:date(8),rates:{...sampleRates}},
    ],
    activity: [{at:new Date().toISOString(),text:'ÖRNEK ÇALIŞMA ALANI HAZIRLANDI'}],
  };
  for(const order of workspace.orders){const trip=workspace.trips.find(t=>t.orderIds.includes(order.id));order.delivery=trip?.status==='YOLDA'?'YÜKLENDİ':trip?.status==='TESLİM EDİLDİ'?'TESLİM EDİLDİ':'BEKLİYOR';}
  const futureDate=new Date(today+'T12:00:00Z');futureDate.setUTCDate(futureDate.getUTCDate()+90);
  for(const vehicle of workspace.vehicles)vehicle.insurance=futureDate.toISOString().slice(0,10);
  futureDate.setUTCDate(futureDate.getUTCDate()+90);
  for(const driver of workspace.drivers)driver.healthExpiry=futureDate.toISOString().slice(0,10);
  workspace.branches=[{id:'b1',name:'MERKEZ',city:'MERKEZ',archived:false}];for(const key of ['customers','carriers','vehicles','drivers','orders','trips','activity','routeDetails']) workspace[key]=[];
  return workspace;
}
