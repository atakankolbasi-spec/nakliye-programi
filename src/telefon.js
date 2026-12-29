import {normalize,valid} from './mrn-model.js';
const $=id=>document.getElementById(id);
const note=text=>$('info').textContent=text;
// Replace with the signed-in company session adapter only after the new project is verified.
// No demo identity or server-side secret is accepted as a company session.
async function cloudSession(){return null}

async function start(session){
 if(!session){
   note('KURULUM BEKLİYOR · BULUT TAKİBİ VE TELEFON BİLDİRİMLERİ KAPALI.');
   return;
 }
 const {url,key,pushKey,branches,accessToken}=session;
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!key.startsWith('sb_publishable_'))throw Error();
 async function api(path,method='GET',value){
   const token=await accessToken();
   if(!token)throw Error();
   const response=await fetch(url+'/rest/v1/'+path,{method,cache:'no-store',redirect:'error',
     headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},
     body:value&&JSON.stringify(value)});
   if(!response.ok)throw Error();
   if(method==='GET')return response.json();
 }
 const safe=fn=>async event=>{
   try{await fn(event)}catch{note('İŞLEM TAMAMLANAMADI. BAĞLANTIYI, OTURUMU VE İZİNLERİ KONTROL EDİN.')}
 };
 const card=(target,label)=>{
   const row=document.createElement('article');
   const b=document.createElement('b');
   b.textContent=label;
   row.append(b);$(target).append(row);
   return row;
 };
 async function load(){
   const docs=await api('nt_watch?select=id,company,branch,kind,mrn,active,checked,result,events&order=checked.desc.nullslast');
   const notes=await api('nt_changes?select=doc,movement&order=id.desc&limit=100');
   $('docs').replaceChildren();$('inbox').replaceChildren();
   for(const d of docs){
     const branch=branches.find(x=>x.company===d.company&&x.branch===d.branch);
     const state=d.events.at(-1)?.state||'HAREKET BEKLENİYOR';
     const status=!d.active?'TAKİP DURDU':!d.checked?'SIRADA':d.result==='empty'?'BİLGİ YOK':d.result==='ok'?'':'SON SORGU BAŞARISIZ';
     const row=card('docs',[branch?.label,d.kind,d.mrn,state,status,d.checked&&new Date(d.checked).toLocaleString('tr-TR')].filter(Boolean).join(' · '));
     if(branch?.edit){
       const button=document.createElement('button');
       button.textContent=d.active?'TAKİBİ DURDUR':'DEVAM ET';
       button.onclick=safe(async()=>{
         await api('nt_watch?id=eq.'+encodeURIComponent(d.id),'PATCH',{active:!d.active});
         await load();
       });
       row.append(button);
     }
   }
   for(const n of notes){
     const d=docs.find(x=>x.id===n.doc);
     if(d)card('inbox',[d.kind,d.mrn,n.movement.state,n.movement.country,new Date(n.movement.utc).toLocaleString('tr-TR')].join(' · '));
   }
   if(!notes.length)card('inbox','YENİ DEĞİŞİKLİK YOK.');
 }
 await load();
 $('remote').hidden=false;
 $('reload').onclick=safe(load);
 const editable=branches.filter(x=>x.edit);
 $('branch').replaceChildren(...editable.map((b,i)=>new Option(b.label,i)));
 $('add').hidden=!editable.length;
 $('add').onsubmit=safe(async e=>{
   e.preventDefault();
   const mrn=normalize($('number').value);
   if(!valid(mrn))return note('18 KARAKTERLİ MRN GİRİN.');
   const {company,branch}=editable[$('branch').selectedIndex];
   await api('nt_watch','POST',{company,branch,kind:$('kind').value,mrn});
   $('number').value='';
   await load();
 });
 if(!isSecureContext||!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)){
   note('BU EKRANDA BİLDİRİM DESTEĞİ YOK. TELEFON KURULUM ADIMLARINA BAKIN.');return;
 }
 await navigator.serviceWorker.register('./telefon-sw.js');
 const reg=await navigator.serviceWorker.ready;
 navigator.serviceWorker.addEventListener('message',safe(e=>e.data==='refresh'&&load()));
 const device=async(endpoint,active)=>{
   const own=await api('nt_devices?select=id,endpoint,active');
   const match=own.find(d=>d.endpoint===endpoint);
   if(match)await api('nt_devices?id=eq.'+encodeURIComponent(match.id),'PATCH',{active});
   else if(active)await api('nt_devices','POST',{endpoint});
 };
 function status(enabled){
   $('enable').disabled=enabled;
   $('disable').hidden=!enabled;
   note(enabled?'BU TELEFON İÇİN BİLDİRİMLER AÇIK.':'BU TELEFONDA BİLDİRİMLER KAPALI.');
 }
 $('enable').onclick=safe(async()=>{
   if(await Notification.requestPermission()!=='granted')return note('BİLDİRİM İZNİ VERİLMEDİ.');
   const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKey});
   await device(sub.endpoint,true);
   status(true);
 });
 $('disable').onclick=safe(async()=>{
   const sub=await reg.pushManager.getSubscription();
   if(sub){await device(sub.endpoint,false);await sub.unsubscribe()}
   status(false);
 });
 const current=await reg.pushManager.getSubscription();
 status(!!current&&Notification.permission==='granted'&&(await api('nt_devices?select=endpoint,active')).some(d=>d.active&&d.endpoint===current.endpoint));
}
cloudSession().then(start).catch(()=>note('BULUT BAĞLANTISI DOĞRULANAMADI.'));