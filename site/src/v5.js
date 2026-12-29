import {storage as localStorage} from './bridge.js';
import {background,registerExisting} from './mrn-watch.js';
registerExisting();
import {animate} from './v5-scene.js';
import {companyKey,driverURL} from './dispatch.js';
import {seed} from './data.js';
import {isoToday,upper,round,availableVehicles,convert,totals} from './domain.js';
import {amountLabel as money,performance,schedule} from './agenda-model.js';
import {totalTripCost} from './records.js';
import {allocation,elapsed,fleetStats,customerResult} from './v5-model.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
const company=localStorage.getItem('nakliye.preview.company')==='demo-b'?'demo-b':'demo-a';
const key=companyKey(company),store=key+'.v5';
const data=JSON.parse(localStorage.getItem(key)||'null')||seed(company);
let snapshot=localStorage.getItem(store);
let state=JSON.parse(snapshot||'{"rows":[],"profile":{}}');
const panels=[
 ['ops','OPERASYON','OPERASYON MERKEZİ',2,'truck-scene'],
 ['driver','SÜRÜCÜ','SÜRÜCÜ DEFTERİ',4,'driver'],
 ['client','MÜŞTERİ','MÜŞTERİ GÖRÜNÜMÜ',6,'depot'],
 ['fleet','FİLO','ARAÇ DOSYASI',3,'alpine'],
 ['border','GÜMRÜK','ULUSLARARASI TAŞIMA',5,'border'],
 ['load','3B YÜKLEME','DORSE PLANLAMA',12,'loading-bay'],
 ['finance','FİNANS','MÜŞTERİ KÂRLILIĞI',7,'truck-scene'],
 ['ask','ASİSTAN','OPERASYON SORULARI',9,'alpine'],
 ['company','FİRMA','FİRMA AYARLARI',8,'depot']];
const find=(type,id)=>data[type].find(v=>v.id===id);
let trip=find('trips','t3')||data.trips[0],vehicle=find('vehicles',trip?.vehicleId)||data.vehicles[0],customer=data.customers[0],page;
const tripUrl=()=>new URLSearchParams({firma:company,sefer:trip.id});
const facts=(...pairs)=>'<div class="facts">'+pairs.map(([label,value])=>'<div><small>'+label+'</small><b>'+esc(value??'—')+'</b></div>').join('')+'</div>';
const card=(title,html)=>'<section><h2>'+title+'</h2>'+html+'</section>';
const hint=text=>'<p>'+esc(text)+'</p>';
const link=(url,title)=>'<a class="btn" href="'+esc(url)+'">'+title+'</a>';
const field=(key,title,val='',type='text',extra='')=>'<label>'+title+'<input type="'+type+'" name="'+key+'" value="'+esc(val)+'" '+(type==='number'?'step="any" min="0" required ':'maxlength="120" ')+extra+'></label>';
const num=(k,label,v=0)=>field(k,label,v,'number');
const choose=(key,title,items,value)=>'<label>'+title+'<select name="'+key+'">'+items.map(x=>{
 const [id,name]=Array.isArray(x)?x:[x,x];
 return '<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(name)+'</option>';
}).join('')+'</select></label>';
const form=(type,fields,label='KAYDET')=>'<form id="'+type+'">'+fields+'<button class="gold">'+label+'</button><div class="error" role="alert"></div></form>';
const today=isoToday();
const rows=(type,id)=>state.rows.filter(r=>r.type===type&&r.ref===id);
const historyList=(list,fn)=>'<div class="log">'+(list.map(r=>'<div><small>'+esc(r.when)+'</small>'+esc(fn(r))+'</div>').join('')||hint('KAYIT YOK.'))+'</div>';
const driver=()=>find('drivers',trip.driverId);
const pickTrip=()=>choose('selectTrip','SEFER',data.trips.map(t=>[t.id,t.code+' · '+t.origin+' / '+t.destination]),trip.id);
const pickCustomer=()=>choose('selectCustomer','MÜŞTERİ',data.customers.map(c=>[c.id,c.name]),customer.id);
function notify(msg){$('#notice').textContent=msg;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('#notice').textContent='',3500)}
function save(type,ref,input){
 if(snapshot!==localStorage.getItem(store))throw Error('VERİ DEĞİŞTİ. SAYFAYI YENİLEYİN.');
 const next=structuredClone(state);
 if(type==='profile')next.profile=input;
 next.rows.unshift({...input,type,ref,when:new Date().toLocaleString('tr-TR')});
 const text=JSON.stringify(next);
 try{localStorage.setItem(store,text)}catch{throw Error('TARAYICIYA KAYDEDİLEMEDİ.')}
 snapshot=text;state=next;render();notify('BU TARAYICIDA KAYDEDİLDİ.');
 if(type==='border')background(company).catch(()=>notify('KAYIT YERELDE. ARKA PLAN TAKİBİ DOĞRULANAMADI.'));
}
const duration=m=>Math.floor(m/60)+' SA '+m%60+' DK';
function border(){
 const list=rows('border',trip.id),last=list[0];
 const balance=list.reduce((a,x)=>a+x.given-x.returned,0);
 return card('GÜMRÜK DOSYASI',link('./mrn.html?'+tripUrl(),'MRN TAKİP MERKEZİ')+facts(['TRANSİT BELGESİ',last?.doc],['MRN',last?.mrn],['ÇIKIŞ GÜMRÜĞÜ',last?.gate],['EUR PALET BAKİYESİ',balance+' ADET'])+hint('VERİLEN EKSİ İADE ALINAN · SEFER TOPLAMI')+
 historyList(list,x=>[x.doc,x.gate,x.mrn,x.depot,x.permit,x.adr,x.ship,x.country,money(x.toll,'EUR'),duration(x.minutes)].filter(Boolean).join(' · ')))+
 card('SINIR GEÇİŞİ','<output>'+(last?duration(last.minutes):'SÜRE HESAPLA')+'</output>'+form('border',
 choose('doc','BELGE',['T1','T2','TIR KARNESİ','DİĞER'])+field('mrn','MRN / KARNE NO','','text','required')+
 field('gate','SINIR KAPISI',last?.gate||'','text','required')+field('depot','GÜMRÜK / ANTREPO')+field('start','GİRİŞ · AYNI SAAT DİLİMİ','','datetime-local','required')+field('end','ÇIKIŞ','','datetime-local','required')+
 field('permit','GEÇİŞ BELGESİ / UBAK')+field('adr','ADR / UN NO')+field('ship','RO-RO / REZERVASYON')+field('country','ÜLKE')+num('toll','GEÇİŞ · EUR')+num('given','VERİLEN PALET')+num('returned','ALINAN PALET'),'GEÇİŞİ KAYDET')+hint('MANUEL KAYIT · RESMÎ SORGU YOK. GEÇİŞ GİDERİ FİNANSA AKTARILMAZ.'));
}
function ops(){
 const x=rows('ops',trip.id)[0];
 return card('YOL DURUMU',facts(['SEFER',trip.status],['SON NOKTA',x?.point],['KALAN MESAFE',x?x.km+' KM':'—'],['TAHMİNİ VARIŞ',x?.eta])+
 form('ops',field('point','SON BİLDİRİLEN KONUM','','text','required')+num('km','KALAN KM')+num('speed','ORTALAMA KM/SA',70)+num('wait','EK BEKLEME · DK')+choose('deviation','GÜZERGÂH',['ROTADA','SAPMA BİLDİRİLDİ']),'KONUM NOTU EKLE')+
 hint('GPS VE TRAFİK BAĞLI DEĞİL. TAHMİN ELLE GİRİLEN SÜRE VE HIZLA HESAPLANIR.')+link('./harita.html?'+tripUrl(),'HARİTAYI AÇ'))+
 card('DÖNÜŞ YÜKÜ',facts(['MÜSAİT ARAÇ',availableVehicles(data).map(v=>v.plate).join(' · ')||'YOK'],['TESLİM NOKTASI',trip.destination])+
 hint('TESLİM ŞEHRİNDEKİ ATANMAMIŞ SİPARİŞLER')+hint(data.orders.filter(o=>o.origin===trip.destination&&!data.trips.some(t=>t.orderIds.includes(o.id))).map(o=>o.code+' · '+o.destination+' · '+o.weight+' TON').join(' / ')||'UYGUN YÜK BULUNAMADI.')+
 link('./#orders','SİPARİŞLER')+historyList(rows('ops',trip.id),x=>x.point+' · '+x.deviation+' · '+x.eta));
}
function driverPanel(){
 const d=driver(),list=rows('driver',trip.id);
 const wages=data.expenses.filter(x=>x.wage&&x.tripId===trip.id&&!x.settled);
 return card('SÜRÜCÜ HESABI',facts(['SÜRÜCÜ',d.name],['AÇIK HAKEDİŞ',wages.map(x=>money(x.amount,x.currency)).join(' / ')||'YOK'],['AÇIK AVANS',money(list.reduce((n,x)=>n+(x.kind==='AVANS'?x.amount:x.kind==='İADE'?-x.amount:0),0),'TRY')])+
 link(driverURL(company,d.id),'FİŞ, TESLİM VE İMZA EKRANI')+hint('AVANSLAR HAKEDİŞTEN OTOMATİK DÜŞMEZ. KAYITLAR BU CİHAZDA KALIR.'))+
 card('SAHA KAYDI',form('driver',choose('kind','İŞLEM',['AVANS','İADE','HASAR TUTANAĞI','PASAPORT','VİZE'])+num('amount','TUTAR · TL')+field('expiry','BELGE BİTİŞİ','','date')+field('note','AÇIKLAMA','','text','required')+'<label>HASAR FOTOĞRAFI<input type="file" accept="image/png,image/jpeg" name="photo"></label>')+
 historyList(list,x=>x.kind+' · '+x.note+' · '+money(x.amount,'TRY')+' '+x.expiry)+list.filter(r=>r.photo?.startsWith('data:image/jpeg;base64,')).map(r=>'<img class="proof" alt="HASAR" src="'+esc(r.photo)+'">').join(''));
}
function clientPanel(){
 const own=data.orders.filter(o=>o.customerId===customer.id);
 return card('YÜKÜM NEREDE?',own.map(o=>{
   const t=data.trips.find(t=>t.orderIds.includes(o.id)),x=t&&rows('ops',t.id)[0];
   return facts([o.code,o.origin+' / '+o.destination],['DURUM',t?.status||'BEKLİYOR'],['TAHMİNİ VARIŞ',x?.eta],['AÇIK BAKİYE',money(o.amount-o.paid,o.currency)]);
 }).join('')+hint('ŞİRKET İÇİ ÖNİZLEME · MÜŞTERİ GİRİŞİ YOKTUR. KARMA SEFER BELGELERİ PAYLAŞILMAZ.'))+
 card('YENİ TAŞIMA TALEBİ',form('request',field('origin','NEREDEN','','text','required')+field('destination','NEREYE','','text','required')+num('weight','TON',1)+field('date','YÜKLEME',today,'date','required'),'TALEBİ KAYDET')+
 historyList(rows('request',customer.id),r=>r.origin+' / '+r.destination+' · '+r.weight+' TON · '+r.date));
}
function fleet(){
 const list=rows('fleet',vehicle.id),stats=fleetStats(list),due=list.filter(x=>x.date).sort((a,b)=>a.date.localeCompare(b.date));
 return card('ARAÇ MALİYETİ',facts(['GİRİLEN GİDER',money(stats.cost,'TRY')],['DOLUM MESAFESİ',stats.distance+' KM'],['LİTRE / 100 KM',stats.average],['KM MALİYETİ',stats.perKm==null?'—':money(stats.perKm,'TRY')])+
 hint('İKİ TAM DOLUM GEREKİR. KM MALİYETİNE İLK DOLUM HARİÇ GİRİLEN TÜM GİDERLER KATILIR. ANA FİNANSA AKTARILMAZ.')+
 hint(due.map(x=>x.kind+' · '+x.date+(x.date<=today?' · KONTROL EDİN':'')).join(' / ')||'PLANLI İŞLEM YOK.')+
 historyList(list,r=>r.kind+' · '+r.km+' KM · '+money(r.amount,'TRY')+' · '+r.note+(r.warning?' · TÜKETİM HEDEF ÜSTÜ':'')))+
 card('SERVİS VE GİDER',form('fleet',choose('kind','İŞLEM',['YAKIT','BAKIM','LASTİK','CEZA','HASAR','SİGORTA','HGS','OTOYOL'])+num('km','KİLOMETRE')+num('amount','TUTAR · TL')+num('litres','TAM DOLUM · LİTRE')+num('limit','HEDEF L / 100 KM',32)+field('date','SONRAKİ KONTROL','','date')+field('note','NOT / LASTİK KONUMU')));
}
function load(){
 return card('İKİNCİ DORSE PLANI',form('load',choose('shape','YÜK',['PALET','VARİL','BORU','SANDIK','MAKİNE'])+choose('tone','MÜŞTERİ RENGİ',[['0','ALTIN'],['1','TURKUAZ'],['2','MAVİ']])+num('count','ADET',42)+num('weight','BİRİM KG',650)+num('length','BOY · CM',120)+num('width','EN · CM',80)+num('height','YÜKSEKLİK · CM',130)+num('capacity','DORSE KAPASİTESİ · KG',24000)+field('secure','SABİTLEME NOTU'),'YERLEŞTİR')+
 hint('TEK KAT · AYNI ÖLÇÜ · 13,60 × 2,48 × 3 M. DIŞ ÖLÇÜLERE GÖRE ŞEMATİK ÖNİZLEME. GERÇEK SEVK İÇİN KULLANILMAZ.')+
 link('./dorse.html?'+tripUrl(),'SEFERİN 3B PLANI VE BOŞALTMA SIRASI'))+
 card('AĞIRLIK DAĞILIMI','<div id="decks"></div><button id="print">YAZDIR / PDF</button>');
}
function decks(input){
 const plans=allocation(input);
 if(plans.length>10)throw Error('BU ÖNİZLEMEDE EN FAZLA 10 DORSE GÖSTERİLİR.');
 $('#decks').innerHTML=hint(input.shape+' · '+plans.length+' DORSE · '+input.secure)+plans.map((p,i)=>'<h3>DORSE '+(i+1)+' · '+p.items.length+' ADET</h3><div class="deck"><canvas width="1380" height="655" aria-label="ÜÇ BOYUTLU YERLEŞİM"></canvas><span></span><button>BOŞALTMAYI OYNAT</button><button>BAŞA DÖN</button></div><svg viewBox="0 0 1360 248" aria-label="ÜSTTEN YÜK PLANI">'+p.items.map(x=>'<rect x="'+x.x+'" y="'+x.y+'" width="'+x.length+'" height="'+x.width+'" rx="7"/>').join('')+'<path d="M0 124H1360" stroke="white" stroke-width="3" stroke-dasharray="14 12"/><circle cy="124" r="16" cx="'+p.center+'" fill="#fff"/></svg>'+facts(['TOPLAM',p.total+' KG'],['ÖNDEN MERKEZ',p.center+' CM'],['SOL',p.left+' KG'],['SAĞ',p.right+' KG'])).join('');
 plans.forEach((plan,index)=>animate(plan,input,index));
}
function finance(){
 const list=rows('bank',customer.id);
 const [rev,cost,profit]=customerResult(data,customer.id,'TRY',convert,totalTripCost);
 return card('SEFER KÂRLILIĞI',facts(['GELİR',money(rev,'TRY')],['MALİYET',money(cost,'TRY')],['KÂR',money(profit,'TRY')])+
 hint('ATANMIŞ SİPARİŞLER · PARSİYEL GİDERLER TONAJ ORANINDA PAYLAŞILIR. İŞLEM KURLARI KULLANILIR.')+
 link('./#agenda','TEKLİFLER, EKSTRE VE NAKİT PLANI')+link('./#finance','TAHSİLATLAR'))+
 card('BANKA NOTLARI',form('bank',choose('kind','HAREKET',['GELEN','GİDEN'])+num('amount','TUTAR')+choose('currency','PARA BİRİMİ',['TRY','EUR','USD'])+field('note','REFERANS','','text','required'))+
 hint('MUTABAKAT İÇİN ÖRNEK NOTLAR. BAKİYEYİ DEĞİŞTİRMEZ. BANKA, VERGİ VE E-FATURA BAĞLANTISI YOKTUR.')+
 historyList(list,x=>x.kind+' · '+money(x.amount,x.currency)+' · '+x.note));
}
function ask(){
 const best=performance(data,'ALL','TRY','vehicles',today.slice(0,7))[0];
 const questions=[
 ['BU AY EN ÇOK KAZANDIRAN ARAÇ?',best?best.title+' · '+money(best.profit,'TRY'):'KAYIT YOK'],
 ['HANGİ ARAÇLAR MÜSAİT?',availableVehicles(data).map(x=>x.plate+' · '+x.capacity+' TON').join(' / ')||'YOK'],
 ['ÖNÜMÜZDEKİ 7 GÜNDEKİ TAHSİLATLAR?',schedule(data).filter(x=>x.type==='customer'&&x.left!==null&&x.left>=0&&x.left<7).map(x=>x.title+' · '+money(x.balance,x.currency)).join(' / ')||'YOK'],
 ['TOPLAM AÇIK ALACAK NE KADAR?',money(totals(data).receivable,'TRY')],
 ['HANGİ BELGELERİN SÜRESİ GEÇTİ?',schedule(data).filter(x=>x.left<0&&!x.balance).map(x=>x.title+' · '+x.label).join(' / ')||'YOK']];
 return card('HIZLI SORULAR',questions.map(([q,a])=>'<details><summary>'+q+'</summary>'+hint(a)+'</details>').join(''))+
 card('FİYAT ÖNERİSİ',form('price',num('cost','MALİYET · TL',85000)+num('margin','KÂR MARJI · %',15),'HESAPLA')+'<output></output>'+hint('YEREL HESAPLAMA · YAPAY ZEKÂ VE CMR OKUMA HİZMETİ BAĞLI DEĞİLDİR.'));
}
function companyPanel(){
 const x=state.profile;
 return card('FİRMA GÖRÜNÜMÜ',form('profile',field('title','FİRMA ADI',x.title||'NAKLİYE','text','maxlength="32" required')+
 choose('theme','VURGU',['ALTIN','TURKUAZ','GÜMÜŞ'],x.theme)+choose('language','DİL TALEBİ',['TÜRKÇE','ENGLISH','DEUTSCH'],x.language)+
 choose('role','ROL TASLAĞI',['MERKEZ','ŞUBE','SÜRÜCÜ','MÜŞTERİ'],x.role)+num('users','KULLANICI HEDEFİ',x.users||5)+num('vehicles','ARAÇ HEDEFİ',x.vehicles||25),'TASLAĞI KAYDET')+
 hint('AD VE RENK BU ÖNİZLEMEYE UYGULANIR. ROL, PAKET VE DİL SEÇİMLERİ TASLAKTIR. GİRİŞ VE GÜVENLİK AYARLARI DEĞİŞMEZ.'))+
 card('İŞLEM GEÇMİŞİ','<button id="backup">ÖNİZLEME YEDEĞİNİ İNDİR</button>'+link('./#settings','FİRMA AYARLARI')+historyList(state.rows,r=>({border:'GÜMRÜK',driver:'SÜRÜCÜ',request:'TALEP',profile:'FİRMA',fleet:'FİLO',ops:'KONUM',bank:'BANKA'}[r.type])+' · '+upper(r.ref)));
}

function input(f){
 const obj={};
 for(const el of f.elements)if(el.name&&el.type!=='file')obj[el.name]=el.type==='number'?Number(el.value):upper(el.value.trim());
 return obj;
}
function render(){
 const selected=panels.find(x=>x[0]===location.hash.slice(1))||panels[4];
 page=selected[0];
 const client=['client','finance'].includes(page),fleetView=page==='fleet',global=['ask','company'].includes(page);
 const t=client?customer?.name:fleetView?vehicle?.plate:global?'NAKLİYE':trip?.code;
 const palette={TURKUAZ:'#76ece0','GÜMÜŞ':'#dae2ee'};
 document.documentElement.style.setProperty('--accent',palette[state.profile.theme]||'#ffda92');
 $('.logo').lastChild.textContent=state.profile.title||'NAKLİYE';
 $('h1').textContent=selected[2];
 $('nav').innerHTML=panels.map(([id,title,,n])=>'<a href="#'+id+'" '+(id===page?'aria-current="page"':'')+'><i style="background-position:'+n%4*100/3+'% '+Math.floor(n/4)*100/3+'%"></i>'+title+'</a>').join('');
 $('#hero').style.backgroundImage='linear-gradient(90deg,#09090afc, #09090ac9 22%,transparent 64%),url("./assets/'+selected[4]+'.png")';
 $('#hero').innerHTML='<div><strong>'+esc(t||'KAYIT YOK')+'</strong>'+(t&&!global?(client?pickCustomer():fleetView?choose('vehicle','ARAÇ',data.vehicles.map(x=>[x.id,x.plate]),vehicle.id):pickTrip()):hint('ÖZEL ÇALIŞMA ALANI'))+'</div>';
 if(t&&!client&&!global&&!fleetView){
   const path=[trip.origin,...rows('border',trip.id).map(x=>x.gate).reverse(),trip.destination];
   $('#hero').innerHTML+='<div class="route">'+path.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
 }
 $('#content').innerHTML=t?({border,ops,driver:driverPanel,client:clientPanel,fleet,load,finance,ask,company:companyPanel})[page]():card('KAYIT YOK',link('./','ANA SAYFAYA DÖN'));
 if($('#print')){$('#print').onclick=()=>window.print();decks(input($('#load')))}
 if($('#backup'))$('#backup').onclick=()=>{
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({company,state,mrn:JSON.parse(localStorage.getItem(key+'.mrn')||'[]')})],{type:'application/json'}));
   a.download='NAKLIYE-V5-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 };
}
$('#hero').onchange=e=>{
 const {name,value}=e.target;
 if(name==='selectTrip'){trip=find('trips',value);vehicle=find('vehicles',trip.vehicleId)}
 if(name==='selectCustomer')customer=find('customers',value);
 if(name==='vehicle')vehicle=find('vehicles',value);
 render();$('#hero select')?.focus();
};
$('#content').oninput=e=>{
 if(page==='border'){
   const x=input($('#border'));
   try{$('output').textContent=duration(elapsed(x.start,x.end))}catch{$('output').textContent='SAATLERİ KONTROL EDİN'}
 }
};
$('#content').onsubmit=async e=>{
 e.preventDefault();
 const f=e.target,x=input(f),id=trip?.id;
 try{
   f.querySelector('.error').textContent='';if(f.id==='load')return decks(x);
   if(f.id==='price'){
     if(x.margin>=100||!x.cost)throw Error('MALİYET VE MARJI KONTROL EDİN.');
     $('output').textContent=money(round(x.cost/(1-x.margin/100)),'TRY');return;
   }
   if(f.id==='border'){
     if(!x.gate||!x.mrn||![x.given,x.returned].every(Number.isInteger))throw Error('BELGE, KAPI VE PALET ADEDİNİ KONTROL EDİN.');
     x.minutes=elapsed(x.start,x.end);
   }
   if(f.id==='ops'){
     if(x.speed<=0)throw Error('ORTALAMA HIZ GİRİN.');
     x.eta=new Date(Date.now()+60000*(60*x.km/x.speed+x.wait)).toLocaleString('tr-TR');
   }
   if(f.id==='fleet'&&x.kind==='YAKIT'){
     const prev=rows('fleet',vehicle.id).find(v=>v.kind==='YAKIT');
     if(!x.litres||prev&&prev.km>=x.km)throw Error('LİTRE VE ARTAN KİLOMETRE DEĞERİ GİRİN.');
     x.warning=prev&&100*x.litres/(x.km-prev.km)>x.limit;
   }
   if(f.id==='request'&&(!x.weight||!x.origin||!x.destination))throw Error('ŞEHİR VE AĞIRLIK GİRİN.');
   if(f.id==='driver'){
     const file=f.elements.photo.files[0];
     if(file){
       if(file.size>8000000||!['image/jpeg','image/png'].includes(file.type))throw Error('EN FAZLA 8 MB JPG VEYA PNG SEÇİN.');
       const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas'),r=Math.min(1,720/Math.max(bitmap.width,bitmap.height));
       canvas.width=bitmap.width*r;canvas.height=bitmap.height*r;
       canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
       x.photo=canvas.toDataURL('image/jpeg',.75);
       if(!f.isConnected)return;
     }
   }
   save(f.id,({request:customer?.id,bank:customer?.id,fleet:vehicle?.id,profile:company})[f.id]||id,x);
 }catch(err){f.querySelector('.error').textContent=err.message}
};

window.onhashchange=()=>{render();window.scrollTo(0,0)};
render();
