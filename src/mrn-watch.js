import {companyKey} from './dispatch.js';
import {normalize,valid} from './mrn-model.js';

export function watchItems(saved,border){
 const items=[];
 const seen=new Set(saved.map(x=>x.number));
 for(const r of saved){
   if(r.archived||r.proof||r.example||r.auto===false||!valid(r.number)||!['T1','T2'].includes(r.kind))continue;
   const e=r.events.at(-1);
   items.push({number:r.number,kind:r.kind,checked:r.checked,status:r.status,
     last:e&&{utc:e.utc,state:e.state,country:e.country}});
 }
 for(const row of border){
   const number=normalize(String(row.mrn||''));
   if(row.type!=='border'||!['T1','T2'].includes(row.doc)||!valid(number)||seen.has(number))continue;
   seen.add(number);
   items.push({number,kind:row.doc});
 }
 return items;
}

export async function background(firm,action='sync',ack){
 const key=companyKey(firm);
 const name=key+'.watchId';
 let id=localStorage.getItem(name);
 if(!id){
   id=crypto.randomUUID();
   localStorage.setItem(name,id);
 }
 const body={scope:firm+':'+id,ack};
 if(action==='sync'){
   body.items=watchItems(JSON.parse(localStorage.getItem(key+'.mrn')||'[]'),
     JSON.parse(localStorage.getItem(key+'.v5')||'{}').rows||[]);
 }
 const json=JSON.stringify(body);
 const res=await fetch('/api/mrn/watch',{method:'POST',headers:{'Content-Type':'application/json'},
   body:json,keepalive:json.length<30000,signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!res.ok)throw Error('watch');
 return res.json();
}

export function registerExisting(){
 try{
  for(const firm of ['demo-a','demo-b']){
   const key=companyKey(firm);
   if(localStorage.getItem(key+'.mrn')||localStorage.getItem(key+'.v5')||localStorage.getItem(key+'.watchId'))
     background(firm).catch(()=>{});
  }
 }catch{}
}