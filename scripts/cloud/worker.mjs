import {lookup} from '../mrn-query.mjs';
import {parseRows} from '../../src/mrn-model.js';

const bytes=new TextEncoder();
const encode=data=>btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const token=object=>encode(bytes.encode(JSON.stringify(object)));
export function pushOrigin(endpoint){
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||
    !['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com'].includes(url.hostname))
   throw Error('unsupported');
 return url.origin;
}
// Empty Web Push: no shipment details leave the application.
export async function push(endpoint,keys,request=fetch){
 const aud=pushOrigin(endpoint);
 const key=await crypto.subtle.importKey('jwk',keys.privateKey,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const body=token({typ:'JWT',alg:'ES256'})+'.'+token({aud,exp:Math.floor(Date.now()/1000)+3600,sub:keys.subject});
 const signed=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,bytes.encode(body));
 const res=await request(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
   headers:{TTL:'3600',Authorization:'vapid t='+body+'.'+encode(new Uint8Array(signed))+', k='+keys.publicKey}});
 return res.ok?'accepted':[404,410].includes(res.status)?'gone':'retry';
}
export async function run({rpc,query=lookup,send,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 const jobs=await rpc('nt_pick',{});
 let checked=0,accepted=0,paused=false;
 for(const j of jobs){
   if(paused)break;
   if(checked)await delay(2500);
   let status='offline',events=j.events;
   try{
     const answer=await query(j.mrn);
     status=answer.status;
     if(status==='ok')events=parseRows(answer.rows,j.events,true);
     if(status==='busy')paused=true;
   }catch{status='format'}
   await rpc('nt_save',{p_id:j.id,p_lease:j.lease,p_result:status,p_events:events});
   checked++;
 }
 const queue=await rpc('nt_send_pick',{});
 for(let i=0;i<queue.length;i+=3){
   await Promise.all(queue.slice(i,i+3).map(async d=>{
     let result='retry';
     try{result=await send(d.endpoint)}catch{}
     await rpc('nt_sent',{p_id:d.change_id,p_device:d.device,p_lease:d.lease,p_result:result});
     if(result==='accepted')accepted++;
   }));
 }
 return {checked,accepted};
}
export function handler(env,request=fetch){
 return async req=>{
   if(req.method!=='POST'||!env.NT_JOB_SECRET||env.NT_JOB_SECRET.length<32||req.headers.get('x-job-secret')!==env.NT_JOB_SECRET)
     return new Response(null,{status:403});
   if(env.NT_ENABLED!=='yes'||!env.NT_PROJECT_REF||env.SUPABASE_URL!=='https://'+env.NT_PROJECT_REF+'.supabase.co')
     return new Response(null,{status:503});
   try{
     const secret=env.NT_SERVER_KEY;
     const keys={privateKey:JSON.parse(env.NT_PUSH_PRIVATE),publicKey:env.NT_PUSH_PUBLIC,subject:env.NT_CONTACT_URL};
     if(!secret||!keys.privateKey.d||!keys.publicKey||new URL(keys.subject).protocol!=='https:')throw Error();
     const rpc=async(name,args)=>{
       const res=await request(env.SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',redirect:'error',
         headers:{apikey:secret,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(7000)});
       if(!res.ok)throw Error();
       if(res.status!==204)return res.json();
     };
     return Response.json(await run({rpc,query:id=>lookup(id,request),send:endpoint=>push(endpoint,keys,request)}));
   }catch{return new Response(null,{status:503})}
 };
}