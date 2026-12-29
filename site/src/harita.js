import {storage as localStorage} from './bridge.js';
import {seed} from './data.js';
import {scopeTrips,upper,deliveryStatus} from './domain.js';
import {companyKey,driverURL} from './dispatch.js';
import {coords} from './cities.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const params=new URLSearchParams(location.search),company=params.get('firma')||'demo-a',driver=params.get('surucu');
const names=['YÜKLEME','TESLİM'];
let data,key,snapshot,trips,t,o,side=1,mode='detail',scale=1,point,stops,customer;
const fields={site:'TESİS',address:'AÇIK ADRES',postal:'POSTA KODU',country:'ÜLKE',gate:'TIR GİRİŞİ',dock:'RAMPA',appointment:'RANDEVU',hours:'ÇALIŞMA SAATLERİ',contact:'YETKİLİ',phone:'TELEFON',note:'SÜRÜCÜ NOTU',lat:'ENLEM',lon:'BOYLAM',km:'KALAN YOL · KM',speed:'ORTALAMA HIZ · KM/SA'};
const photos={warehouse:'DEPO FOTOĞRAFI',entry:'GİRİŞ FOTOĞRAFI'};
const customerOf=x=>data.customers.find(c=>c.id===x.customerId);
const city=(x,i)=>i?x.destination:x.origin;
function place(x,i){
 const p=x.paper||{};
 return {site:i?p.receiver:p.sender,address:i?p.receiverAddress:p.senderAddress,gate:i?p.unloading:p.loading,note:p.instructions,
 ...data.routeDetails?.find(r=>r.order===x.id&&r.side===i)};
}
function position(r){
 return r.lat&&r.lon?[Number(r.lon),Number(r.lat)]:null;
}
function init(){
 key=companyKey(company);
 snapshot=localStorage.getItem(key);
 data=snapshot===null?seed(company):JSON.parse(snapshot);
 if(data.companyId!==company||data.version!==1)throw Error();
 trips=scopeTrips(data,params.get('sube')||'ALL','ALL').filter(x=>x.orderIds.length&&(!driver||x.driverId===driver));
 t=trips.find(v=>v.id===params.get('sefer'))||(!params.has('sefer')&&trips[0]);
 if(!t)throw Error();
 if(driver){$('back').href=driverURL(company,driver);$('back').textContent='‹ SÜRÜCÜ';$('edit').hidden=true;}
 trips.forEach(x=>$('trip').add(new Option(x.code+' · '+x.origin+' → '+x.destination+' · '+(data.vehicles.find(v=>v.id===x.vehicleId)?.plate||'ARAÇ YOK'),x.id,false,x===t)));
 $('trip').onchange=()=>{params.set('sefer',$('trip').value);params.delete('siparis');params.delete('nokta');location.search=params};
 const orders=t.orderIds.map(id=>data.orders.find(x=>x.id===id));
 o=orders.find(x=>x.id===params.get('siparis'))||orders[0];
 side=params.get('nokta')==='0'?0:1;
 orders.forEach(x=>$('order').add(new Option(x.code+' · '+(customerOf(x)?.name||'MÜŞTERİ'),x.id,false,x===o)));
 $('order').onchange=()=>{o=orders.find(x=>x.id===$('order').value);render()};
 stops=[...orders.map(x=>[x,0]),...orders.slice().sort((a,b)=>(a.paper?.stop??999)-(b.paper?.stop??999)).map(x=>[x,1])];
 render();
}
function render(){
 customer=customerOf(o);point=place(o,side);
 params.set('siparis',o.id);params.set('nokta',side);
 history.replaceState(null,'','?'+params);
 $('order').value=o.id;
 $('status').textContent='';
 const v=k=>esc(point[k]||'—');
 const address=[point.site,point.address,[point.postal,city(o,side),point.country].filter(Boolean).join(' ')].filter(Boolean);
 const gps=position(point)?.reverse().join(',');
 const query=gps||[point.address,address.at(-1)].filter(Boolean).join(', ');
 $('nav').href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(query);
 $('pin').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query);
 $('share').disabled=$('pin').hidden=$('nav').hidden=!gps&&!point.address;
 const text=[...address,point.gate&&'GİRİŞ '+point.gate,point.dock&&'RAMPA '+point.dock].filter(Boolean).join('\n');
 $('copy').onclick=()=>copy(text);
 $('share').onclick=async()=>{
   const url=$('pin').href;
   if(navigator.share)try{await navigator.share({text,url});return}catch(e){if(e.name==='AbortError')return}
   await copy(text+'\n'+url);
 };
 const eta=point.km&&point.speed?new Date(Date.now()+3600000*point.km/point.speed).toLocaleString('tr-TR',{dateStyle:'short',timeStyle:'short'}):'—';
 const pair=(a,b)=>`<div class="pair"><div><small>${fields[a]}</small>${v(a)}</div><div><small>${fields[b]}</small>${v(b)}</div></div>`;
 $('info').innerHTML=names.map((name,i)=>`<button data-side="${i}" aria-pressed="${side===i}"><b>0${i+1}</b>${name} · ${esc(city(o,i))}</button>`).join('')+
 `<article><h2>${address.map(esc).join('<br>')}</h2>${!point.address?'<p>AÇIK ADRES GİRİLMEDİ.</p>':''}
 ${pair('gate','dock')}${pair('appointment','hours')}
 <div><small>SÜRÜCÜ NOTU</small>${v('note')}</div>
 ${pair('contact','phone')}
 <p>${gps?'KONUM · '+esc(gps):'KOORDİNAT YOK · ADRESLE ARAMA'}</p>
 ${Object.entries(photos).map(([k,label])=>point[k]?.startsWith('data:image/jpeg;base64,')?`<details><summary>${label}</summary><img alt="${label}" src="${esc(point[k])}"></details>`:'').join('')}
 </article>`;
 $('info').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{side=i;mode='detail';render();$('info').querySelectorAll('button')[i].focus()});
 $('route').innerHTML=`<h2>DURAK SIRASI</h2><p>KALAN · ${v('km')} KM · TAHMİNİ VARIŞ ${eta}</p><p>ELLE GİRİLEN MESAFE VE HIZLA, ŞİMDİDEN İTİBAREN MOLASIZ TAHMİN</p>`+
 stops.map(([x,i],j)=>`<button aria-pressed="${x===o&&i===side}">${j+1} · ${names[i]} · ${esc(x.code)}<br>${esc(city(x,i))} · ${esc(place(x,i).site)}${i&&deliveryStatus(data,x)==='TESLİM EDİLDİ'?' ✓':''}</button>`).join('');
 $('route').querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{[o,side]=stops[j];render();$('stage').scrollIntoView()});
 draw();
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);$('status').textContent='KOPYALANDI.'}
 catch{$('status').textContent='ELLE KOPYALAYIN · '+text}
}
function draw(){
 scale=1;dx=dy=0;
 for(const id of ['overview','detail'])$(id).setAttribute('aria-pressed',mode===id);
 const pic=$('picture');
 pic.style.transform='';pic.style.touchAction='auto';
 pic.className=mode;
 if(mode==='detail'){
   pic.innerHTML='<b class="gate">'+esc(point.gate||'TIR GİRİŞİ')+'</b><b class="dock">RAMPA '+esc(point.dock||'—')+'</b>';
   $('legend').textContent='TEMSİLİ DEPO';
   return;
 }
 function project(p){
   if(!p)return null;
   const rad=Math.PI/180;
   const x=500+1060*(p[0]-19.5)*rad,y=250+1060*Math.log(Math.tan(135.5*rad/2)/Math.tan((90+p[1])*rad/2));
   return x>=0&&x<=1000&&y>=0&&y<=540?[x,y]:null;
 }
 const dots=stops.map(([x,i])=>project(position(place(x,i))||coords[city(x,i)]));
 const fleet=trips.filter(x=>x!==t&&x.status!=='TESLİM EDİLDİ').map(x=>{
   const a=project(coords[x.origin]),b=project(coords[x.destination]);
   if(!a||!b)return '';
   return '<polyline points="'+a+' '+b+'" stroke="#d8b278" stroke-width="3" opacity=".6"/><circle cx="'+a[0]+'" cy="'+a[1]+'" r="5" fill="#efcf91"/>';
 }).join('');
 const selected=stops.findIndex(([x,i])=>x===o&&side===i);
 $('legend').textContent='TEMSİLİ ROTA · '+dots.filter(Boolean).length+' / '+dots.length+' DURAK · NATURAL EARTH';
 pic.innerHTML=`<svg viewBox="0 0 1000 540" aria-label="TEMSİLİ GÜZERGÂH"><image width="1000" height="540" href="./assets/europe.svg"/>${fleet}
 ${dots.map((p,j)=>p&&dots[j-1]?`<polyline points="${dots[j-1]} ${p}" stroke="#ffbd56" stroke-width="4" stroke-dasharray="7 4"/>`:'').join('')}
 ${dots.map((p,j)=>({p,j})).sort((a,b)=>Number(a.j===selected)-Number(b.j===selected)).map(({p,j})=>p?`<g transform="translate(${p})"><circle r="10" fill="${j===selected?'#43fff2':'#ffcb73'}" stroke="black"/>${j===selected?`<text y="-18" text-anchor="middle" font-size="22" stroke="black" stroke-width="5" paint-order="stroke" fill="white">${esc(city(o,side))}</text>`:''}</g>`:'').join('')}</svg>`;
}
for(const id of ['overview','detail'])$(id).onclick=()=>{mode=id;draw()};
$('zoom').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
 scale=Math.min(3,Math.max(1,scale+(i?-.5:.5)));
 pan();
});

let dx=0,dy=0,drag;
function pan(){
 const pic=$('picture');
 const clamp=(v,n)=>Math.max(-n,Math.min(n,v));
 dx=clamp(dx,pic.clientWidth*(scale-1)/2);
 dy=clamp(dy,pic.clientHeight*(scale-1)/2);
 pic.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
 pic.style.touchAction=scale>1?'none':'auto';
}
$('picture').onpointerdown=e=>{
 if(scale===1)return;
 drag=[e.clientX-dx,e.clientY-dy];
 $('picture').setPointerCapture(e.pointerId);
};
$('picture').onpointermove=e=>{if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];pan()}};
$('picture').onlostpointercapture=()=>{drag=null};
const dialog=document.querySelector('dialog'),form=$('editor');
$('cancel').onclick=()=>dialog.close();
let draft;
$('edit').onclick=()=>{
 if(driver)return;
 const saved=(data.routeDetails||[]).filter(r=>data.orders.some(x=>x.id===r.order&&x.customerId===o.customerId));
 const choices=[point,...saved,...(customer?.addresses||[]).filter(a=>!saved.some(r=>r.address===a)).map(address=>({address}))];
 form.querySelector('h2').textContent=names[side]+' · '+city(o,side);
 form.querySelector('p').textContent='';
 $('fields').innerHTML='<label>KAYITLI MÜŞTERİ ADRESLERİ<select id="savedAddress"></select></label>'+
 Object.entries(fields).map(([k,label])=>`<label>${label}<input name="${k}" maxlength="${k==='address'?400:160}" ${k==='address'?'required':''}></label>`).join('')+
 Object.entries(photos).map(([k,label])=>`<label>${label}<input type="file" name="${k}" accept="image/png,image/jpeg,image/webp"></label>`).join('')+
 '<label><input name="remember" type="checkbox"> MÜŞTERİ KARTINA DA EKLE</label>';
 choices.forEach((r,i)=>$('savedAddress').add(new Option(i?[r.site,r.address].filter(Boolean).join(' · '):'BU DURAK',i)));
 function fill(){
  const i=$('savedAddress').selectedIndex;
  draft={...choices[i]};
  for(const k in fields)form.elements.namedItem(k).value=(i&&['appointment','km','speed'].includes(k)?'':draft[k])??'';
  for(const k in photos)form.elements.namedItem(k).value='';
 }
 $('savedAddress').onchange=fill;fill();dialog.showModal();
};
async function shrink(file){
 if(!file.size)return;
 if(file.size>10000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('10 MB ALTINDA JPG, PNG VEYA WEBP SEÇİN.');
 const bitmap=await createImageBitmap(file);
 const ratio=Math.min(1,800/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 return canvas.toDataURL('image/jpeg',.72);
}
form.onsubmit=async event=>{
 event.preventDefault();
 if(driver)return;
 const f=new FormData(form),r={order:o.id,side};
 const submit=form.querySelector('.gold');
 submit.disabled=true;
 try{
   for(const k in fields)r[k]=upper(f.get(k)).trim();
   if(!r.address)throw Error('AÇIK ADRES GİRİN.');
   if(Boolean(r.lat)!==Boolean(r.lon))throw Error('ENLEM VE BOYLAMI BİRLİKTE GİRİN.');
   if(Boolean(r.km)!==Boolean(r.speed))throw Error('MESAFE VE HIZI BİRLİKTE GİRİN.');
   for(const [k,min,max] of [['lat',-90,90],['lon',-180,180],['km',0,50000],['speed',1,150]])if(r[k]){
     r[k]=r[k].replace(',','.');
     if(!/^-?\d+(\.\d+)?$/.test(r[k])||+r[k]<min||+r[k]>max)throw Error(fields[k]+' · GEÇERSİZ DEĞER.');
   }
   const next=structuredClone(data);
   if(f.has('remember')){
     const c=next.customers.find(x=>x.id===o.customerId);
     c.addresses??=[];
     if(!c.addresses.includes(r.address))c.addresses.push(r.address);
     if(c.addresses.length>20)throw Error('MÜŞTERİ KARTINA EN FAZLA 20 ADRES EKLENEBİLİR.');
   }
   for(const k in photos)r[k]=await shrink(f.get(k))||draft[k];
   if(!dialog.open)return;
   next.routeDetails=[...(next.routeDetails||[]).filter(x=>x.order!==r.order||x.side!==r.side),r];
   if(localStorage.getItem(key)!==snapshot)throw Error('KAYITLAR DEĞİŞTİ. SAYFAYI YENİLEYİN.');
   const raw=JSON.stringify(next);
   localStorage.setItem(key,raw);snapshot=raw;
   data=next;dialog.close();render();$('status').textContent='DURAK KAYDEDİLDİ.';
 }catch(e){form.querySelector('p').textContent=e.name==='Error'?e.message:'KAYDEDİLEMEDİ. FOTOĞRAFI VE TARAYICI ALANINI KONTROL EDİN.'}
 finally{submit.disabled=false}
};
try{init()}catch{
 document.querySelector('main').textContent='SEFER AÇILAMADI. FİRMA VE SEFERİ KONTROL EDİN.';
}