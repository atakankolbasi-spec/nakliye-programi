import {normalize,valid} from './mrn-model.js';
import {url,key,alias} from './nt-public.js';
import {loginName,manage,employee} from './staff.js';
import {acilis} from '../acilis/bagla.js';
import {sampleRates} from './domain.js';
import {kurAl,kurYazi} from './bulut/kur.js';
import {yakitYukle} from './yakit.js';
const authKey='nt.private.session.1';
const get=()=>JSON.parse(sessionStorage.getItem(authKey)||'null');
const exit=()=>{sessionStorage.removeItem(authKey);location.reload()};
const style=document.createElement('style');
style.textContent=`
#ntLogin{position:fixed;inset:0;z-index:2147483647;background:radial-gradient(ellipse at 50% 35%,#1b1307,#000 68%);color:#fff;display:grid;place-content:center;justify-items:center;gap:8px;padding:24px 6vw;font:800 16px/1.5 Manrope,Arial,sans-serif;overflow:auto}
#ntLogin form{width:min(88vw,400px);display:grid;gap:19px}
#ntLogin img{display:block;width:min(39dvh,72vw,345px);height:auto;mix-blend-mode:screen}
#ntLogin h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#ntLogin label{color:#ffe3a6;font-size:13px;letter-spacing:1.3px}
@media(max-height:600px) and (min-width:700px){#ntLogin{grid-template-columns:auto auto;align-items:center;gap:5vw}}
#ntLogin h1{font:800 34px/1.1 Manrope,Arial,sans-serif;color:#ffe5ac;border:0;padding:0;margin:0}
#ntLogin input,#ntLogin button{box-sizing:border-box;width:100%;background:#17191c;color:#fff;border:1px solid #d0ae72;border-radius:10px;padding:14px;font-size:17px;text-transform:none}
#ntLogin button{background:linear-gradient(120deg,#ffe4af,#dfa654);font-weight:800;color:#100b04;cursor:pointer}
#ntLogin output{color:#ffcb94;font-size:14px}
#ntLogin form{box-sizing:border-box;min-width:0;gap:10px}
#ntLogin strong{color:#f6ca82;letter-spacing:2px}
#ntLogin input{min-width:0;letter-spacing:normal}
#ntLogin :focus-visible{outline:3px solid #ffe0a1;outline-offset:3px}
#ntLogin button:disabled{opacity:.7;cursor:wait}
#ntLogin output:empty{display:none}
#ntBar{position:relative;z-index:21;background:#141618;border-bottom:1px solid #775934;padding:9px 3vw 9px max(4vw,95px);display:flex;align-items:center;justify-content:flex-end;gap:14px;flex-wrap:wrap;font:800 14px/1.5 Manrope,Arial,sans-serif}
#ntBar a,#ntBar button{color:#ffe1a3;background:none;border:0;cursor:pointer;font:inherit;min-height:0;padding:4px;text-decoration:none}
#ntBar span{margin-right:auto;color:#70e7cf}
#ntBar i{font-style:normal;color:#c9b48c;font-size:13px}#ntBar i:empty{display:none}
#ntBar.busy{position:sticky;top:0;z-index:99999}
#ntBar.busy span{color:#ffd7a6}
@media(max-width:760px){#ntBar{padding:8px 14px;gap:6px 12px;justify-content:flex-start}}
@media print{#ntBar{display:none}}`;
document.head.append(style);
async function grant(type,payload){
 const r=await fetch(url+'/auth/v1/token?grant_type='+type,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error'});
 if(!r.ok)throw Error('login');
 const {access_token,refresh_token,expires_in}=await r.json();
 sessionStorage.setItem(authKey,JSON.stringify({access_token,refresh_token,until:Date.now()+expires_in*1000}));
 return access_token;
}
let refreshing;
async function token(){
 const s=get();
 if(!s)throw Error('signed out');
 if(s.until>Date.now()+45000)return s.access_token;
 return refreshing??=grant('refresh_token',{refresh_token:s.refresh_token}).finally(()=>{refreshing=null});
}
async function api(path,method='GET',body){
 const response=await fetch(url+'/rest/v1/'+path,{method,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(17000),
 headers:{apikey:key,Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
 if(!response.ok)throw Error('cloud');
 if(response.status!==204)return response.json();
}
async function staffCall(data){
 const r=await fetch(url+'/functions/v1/nt-staff',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(18000),redirect:'error'});
 if(!r.ok)throw Error('staff');
 return r.json();
}
function gate(){
 sessionStorage.removeItem(authKey);
 const box=document.createElement('div');
 box.id='ntLogin';
 box.innerHTML=`<img src="${new URL('../acilis/logo.png',import.meta.url).href}" alt="TRUCK OPERATION" width="1254" height="1254"><form method="post">
 <h1>PROGRAM GİRİŞİ</h1>
 <label for="ntUser">KULLANICI ADI</label>
 <input id="ntUser" name="username" required maxlength="64" autocomplete="username" autocapitalize="none" spellcheck="false">
 <label for="ntPassword">ŞİFRE</label>
 <input type="password" id="ntPassword" name="password" required autocomplete="current-password">
 <button type="submit">GİRİŞ YAP　→</button><output role="status"></output></form>`;
 document.body.replaceChildren(box);
 acilis(box);
 const user=box.querySelector('#ntUser'),field=box.querySelector('#ntPassword'),message=box.querySelector('output');
 box.querySelector('form').onsubmit=async e=>{
   e.preventDefault();
   const button=box.querySelector('button');
   button.disabled=true;
   message.textContent='BAĞLANIYOR…';
   try{
     const name=loginName(user.value);
     if(!/^[a-z][a-z0-9._-]{2,31}$/.test(name))throw Error('login');
     await grant('password',{email:name==='admin'?alias:'nt.staff.'+name+'@example.com',password:field.value});
     location.reload();
   }catch{
     message.textContent='GİRİŞ YAPILAMADI. KULLANICI ADINI, ŞİFREYİ VE BAĞLANTIYI KONTROL EDİN.';
     field.value='';button.disabled=false;field.focus();
   }
 };
 return new Promise(()=>{});
}
export const space=await (async()=>{
 if(!get())return gate();
 try{
   const [s]=await api('nt_space?select=company,branch,rev,data,push_key,read_to,last_success');
   if(!s)return employee(staffCall,async()=>{
     sessionStorage.removeItem('nt.driver.preview');
     document.body.replaceChildren();
     try{await fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(4000)})}catch{}
     exit();
   });
   return s;
 }catch{return gate()}
})();
const bar=document.createElement('nav');
bar.id='ntBar';
bar.innerHTML='<i data-kur></i><span role="status">BULUT BAĞLI</span><a href="./">ANA SAYFA</a><a href="./mrn.html">T1 / T2</a><a href="./telefon.html">TELEFON</a><button>ÇIKIŞ</button>';
document.body.prepend(bar);
// Günün Merkez Bankası kuru ve motorin fiyatları arka planda alınır; alınamazsa son alınan kullanılır.
kurAl(async()=>{
 const r=await fetch(url+'/functions/v1/kur',{headers:{apikey:key},signal:AbortSignal.timeout(4000),redirect:'error'});
 if(!r.ok)throw Error();
 return r.json();
},localStorage,sampleRates).then(k=>{if(k)bar.querySelector('[data-kur]').textContent=kurYazi(k)}).catch(()=>{});
try{yakitYukle(JSON.parse(localStorage.getItem('nt.yakit')))}catch{}
fetch(url+'/functions/v1/yakit',{headers:{apikey:key},signal:AbortSignal.timeout(20000),redirect:'error'}).then(r=>r.ok?r.json():Promise.reject()).then(v=>{if(yakitYukle(v))localStorage.setItem('nt.yakit',JSON.stringify(v))}).catch(()=>{});
const users=document.createElement('button');
users.textContent='KULLANICILAR';
users.onclick=()=>manage(staffCall);
bar.append(users);
let chain=Promise.resolve(),dirty=0,blocked=false;
function status(text,busy=false){
 bar.classList.toggle('busy',busy);
 bar.querySelector('span').textContent=text;
}
bar.querySelector('button').onclick=async()=>{
 if(dirty&&!blocked)return;
 if(blocked&&!confirm('KAYDEDİLEMEYEN DEĞİŞİKLİKLER VAR. ÇIKIŞ YAPILSIN MI?'))return;
 try{
   const reg=await navigator.serviceWorker?.getRegistration();
   const sub=await reg?.pushManager?.getSubscription();
   if(sub){
     const devices=await api('nt_devices?select=id,endpoint');
     const found=devices.find(d=>d.endpoint===sub.endpoint);
     if(found)await api('nt_devices?id=eq.'+encodeURIComponent(found.id),'PATCH',{active:false});
     await sub.unsubscribe();
   }
   await fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+await token()}});
 }finally{dirty=0;exit()}
};
addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
const main='nakliye.preview.v1';
const memory=space.data;
function jobs(k,v){
 if(k!==main+'.v5'&&k!==main+'.mrn')return [];
 const saved=JSON.parse(memory[main+'.mrn']||'[]');
 const result=new Map();
 if(k===main+'.v5')for(const row of JSON.parse(v).rows||[]){
   const number=normalize(String(row.mrn||''));
   if(row.type==='border'&&valid(number)&&['T1','T2'].includes(row.doc)&&!result.has(number)&&!saved.some(x=>x.number===number))
     result.set(number,{number,kind:row.doc,open:true});
 }
 if(k===main+'.mrn')for(const r of saved){
   if(!r.example&&valid(r.number))result.set(r.number,{number:r.number,kind:r.kind,open:!r.archived&&!r.proof&&r.auto!==false});
 }
 return [...result.values()];
}
export const storage={
 keysForCloud(){return memory},
 getItem(k){if(k==='nakliye.driver.practice.1')return sessionStorage.getItem('nt.driver.preview');return Object.hasOwn(memory,k)?memory[k]:null},
 setItem(k,v){
   if(blocked)throw Error('BULUT KAYDI DURDU.');
   if(k==='nakliye.preview.company'||memory[k]===v)return;
   if(k==='nakliye.driver.practice.1'){sessionStorage.setItem('nt.driver.preview',v);return}
   if(!k.startsWith(main)||k.startsWith(main+'.demo-b'))throw Error('KAYIT ALANI GEÇERSİZ.');
   memory[k]=v;
   const payload={...memory},watch_list=jobs(k,v);
   dirty++;status('BULUTA KAYDEDİLİYOR…',true);
   chain=chain.then(async()=>{
     if(blocked)return;
     space.rev=await api('rpc/nt_store','POST',{expected:space.rev,payload,watch_list});
     dirty--;
     if(!dirty)status('BULUTA KAYDEDİLDİ');
   }).catch(()=>{blocked=true;status('KAYDEDİLMEDİ · BAĞLANTIYI VE DİĞER AÇIK EKRANLARI KONTROL EDİN. SAYFAYI YENİLEYİN.',true)});
 }
};
export async function phoneRecord(number,kind,enabled,create=false){
 const k=main+'.mrn';
 const rows=JSON.parse(memory[k]||'[]');
 const existing=rows.find(x=>x.number===number);
 if(create&&existing||existing?.archived||existing?.proof)throw Error('record');
 if(existing)existing.auto=enabled;
 else rows.push({number,kind,trip:'general',events:[],auto:enabled});
 storage.setItem(k,JSON.stringify(rows));
 await chain;
 if(blocked)throw Error('conflict');
}
export async function cloudSession(){
 return {url,key,pushKey:space.push_key,accessToken:token,branches:[{company:space.company,branch:space.branch,label:'MERKEZ',edit:true}]};
}
export async function background(firm,action,ack){
 await chain;
 if(blocked)throw Error();
 if(ack){await api('nt_space?company=eq.'+space.company,'PATCH',{read_to:ack});space.read_to=ack}
 const [docs,changes,check]=await Promise.all([
   api('nt_watch?select=id,mrn,kind,active,checked,result,events'),
   api('nt_changes?select=id,doc,movement&id=gt.'+space.read_to+'&order=id.desc&limit=150'),
   api('nt_space?select=last_success')]);
 if(!check[0]?.last_success||Date.now()-Date.parse(check[0].last_success)>300000)throw Error('heartbeat');
 return {items:docs.filter(d=>d.active).map(d=>({number:d.mrn,checked:Date.parse(d.checked)||0,status:d.result,history:d.events})),
 notes:changes.flatMap(n=>{const d=docs.find(x=>x.id===n.doc);return d?[{id:n.id,number:d.mrn,kind:d.kind,...n.movement}]:[]})};
}
