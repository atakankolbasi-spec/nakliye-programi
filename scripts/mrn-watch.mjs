import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {valid,parseRows} from '../src/mrn-model.js';
import {lookup} from './mrn-query.mjs';

const period=30*60*1000;
const exec=promisify(execFile);
export async function desktop(kind,ending){
 if(process.platform!=='win32')return false;
 // No MRN or external text is interpolated into PowerShell.
 const command=`
 $ErrorActionPreference='Stop'
 Add-Type -AssemblyName System.Windows.Forms
 Add-Type -AssemblyName System.Drawing
 $icon=New-Object System.Windows.Forms.NotifyIcon
 try {
   $icon.Icon=[System.Drawing.SystemIcons]::Information
   $icon.Text='NAKLİYE'
   $icon.Visible=$true
   $icon.ShowBalloonTip(9000,'NAKLİYE · GÜMRÜK TAKİBİ',$env:MRN_NOTICE,[System.Windows.Forms.ToolTipIcon]::Info)
   for($i=0;$i -lt 100;$i++){[System.Windows.Forms.Application]::DoEvents();Start-Sleep -Milliseconds 100}
 } finally {$icon.Dispose()}
 `;
 try{
   await exec('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],
    {windowsHide:true,timeout:30000,env:{...process.env,MRN_NOTICE:kind+' · …'+ending+' DURUMU DEĞİŞTİ. MRN TAKİP MERKEZİNİ AÇIN.'}});
   return true;
 }catch{return false}
}

export function createWatch({file,query=lookup,notify=desktop,now=Date.now}={}){
 let groups={},running=false,pause=0,unavailable=false;
 if(file){
   try{groups=JSON.parse(readFileSync(file,'utf8'))}
   catch(err){if(err.code!=='ENOENT')unavailable=true}
 }
 function save(){
   if(unavailable)throw Error('storage');
   if(!file)return;
   try{
     mkdirSync(dirname(file),{recursive:true});
     writeFileSync(file+'.next',JSON.stringify(groups));
     renameSync(file+'.next',file);
   }catch{unavailable=true;throw Error('storage')}
 }
 function record(group,item,latest,at){
   const old=item.last;
   if(!latest||old&&latest.utc<old.utc)return;
   if(old&&old.utc===latest.utc&&old.state===latest.state&&old.country===latest.country)return;
   item.last=latest;
   if(!old&&!item.wasEmpty)return;
   const note={id:++group.sequence,at,number:item.number,kind:item.kind,...latest};
   group.notes.unshift(note);
   group.notes.length=Math.min(group.notes.length,150);
   Promise.resolve().then(()=>notify(item.kind,item.number.slice(-4))).then(ok=>{
     note.sent=!!ok;save();
   }).catch(()=>{note.sent=false});
 }
 function sync({scope,items,ack}){
   if(unavailable||typeof scope!=='string'||!/^demo-[ab]:[a-f0-9-]{36}$/.test(scope))throw Error('scope');
   const g=groups[scope]??={items:{},notes:[],sequence:0};
   if(ack!==undefined){
     if(!Number.isSafeInteger(ack)||ack<0||ack>g.sequence)throw Error('ack');
     g.notes=g.notes.filter(n=>n.id>ack);save();
   }
   if(items!==undefined){
     if(!Array.isArray(items)||items.some(x=>typeof x.number!=='string'||!valid(x.number)||!['T1','T2'].includes(x.kind)||
       x.last&&(!Number.isFinite(Date.parse(x.last.utc))||typeof x.last.state!=='string'||typeof x.last.country!=='string')))throw Error('items');
     const next={};
     for(const x of items){
       const item=g.items[x.number]||{number:x.number,next:now()+15000};
       item.kind=x.kind;
       const at=Date.parse(x.checked);
       if(!item.last&&x.last&&!item.wasEmpty)item.last={country:x.last.country,state:x.last.state,utc:x.last.utc};
       if(at>(item.checked||0)&&at<=now()+60000&&typeof x.status==='string'){
         item.checked=at;
         item.status=x.status;
         item.next=at+period+15000;
         if(x.status==='empty')item.wasEmpty=true;
         if(x.last&&x.status==='ok')record(g,item,{utc:x.last.utc,state:x.last.state,country:x.last.country},at);
       }
       next[item.number]=item;
     }
     g.items=next;
     save();
   }
   return {items:Object.values(g.items),notes:g.notes};
 }
 async function step(){
   if(running||unavailable||now()<pause)return;
   let candidate;
   for(const g of Object.values(groups))for(const item of Object.values(g.items)){
     if(item.next<=now()&&(!candidate||item.next<candidate.item.next))candidate={g,item};
   }
   if(!candidate)return;
   const {g,item}=candidate;
   running=true;
   const checked=item.checked;
   try{
     const result=await query(item.number).catch(()=>({status:'offline'}));
     if(g.items[item.number]!==item||item.checked!==checked)return;
     item.checked=now();
     item.next=now()+period;
     item.status=result.status;
     if(result.status==='busy')pause=now()+period;
     if(result.status==='empty')item.wasEmpty=true;
     if(result.status==='ok'){
       try{
         const lines=[...new Set([...(item.rows||'').split('\n'),...result.rows.split('\n')].filter(Boolean))].join('\n');
         const {utc,state,country}=parseRows(lines).at(-1);
         item.rows=lines;
         record(g,item,{utc,state,country},item.checked);
       }catch{item.status='format'}
     }
     save();
   }finally{running=false}
 }
 return {sync,step};
}

export async function watchRequest(req,res,port,watch){
 const host='127.0.0.1:'+port;
 function reply(code,json){
   res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
   res.end(JSON.stringify(json));
 }
 if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||
    req.headers['content-type']!=='application/json'||!(Number(req.headers['content-length'])<=512000))
   return reply(403,{});
 try{
   let body='';
   req.setEncoding('utf8');
   for await(const part of req)body+=part;
   reply(200,watch.sync(JSON.parse(body)));
 }catch{reply(503,{})}
}