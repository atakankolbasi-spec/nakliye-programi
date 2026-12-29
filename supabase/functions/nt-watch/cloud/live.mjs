import {run,push} from './worker.mjs';
import {lookup} from '../mrn-query.mjs';
const encode=data=>btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
export function live(env,contact,alias){
 const base=env.SUPABASE_URL;
 const key=env.SUPABASE_SERVICE_ROLE_KEY||JSON.parse(env.SUPABASE_SECRET_KEYS||'{}').default;
 async function call(path,data,method='POST'){
   const headers={apikey:key,'Content-Type':'application/json'};
   if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
   const res=await fetch(base+path,{method,headers,body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(8500)});
   if(!res.ok)throw Error(String(res.status));
   const raw=await res.text();
   return raw?JSON.parse(raw):null;
 }
 const rpc=(name,args)=>call('/rest/v1/rpc/'+name,args);
 return async req=>{
   const job=req.headers.get('x-job-secret');
   if(req.method!=='POST'||!job||job.length!==80)return new Response(null,{status:403});
   let stage='authorization';
   try{
     let keys=await rpc('nt_system',{job});
     if(!keys.publicKey){
       stage='key';
       const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
       const public_key=encode(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)));
       const private_key=await crypto.subtle.exportKey('jwk',pair.privateKey);
       keys=await rpc('nt_system',{job,public_key,private_key});
     }
     if(keys.password){
       stage='owner';
       const owner=await call('/auth/v1/admin/users',{email:alias,password:keys.password,email_confirm:true,app_metadata:{nt_owner:true}});
       stage='membership';
       keys=await rpc('nt_system',{job,new_owner:owner.id});
     }
     keys.subject=contact;
     if(req.headers.get('x-nt-probe')==='1'){
       stage='probe';
       const result=await lookup('26TRDEMO0000000001');
       return Response.json({test:result.status});
     }
     stage='worker';
     const counts=await run({rpc,query:lookup,send:endpoint=>push(endpoint,keys)});
     stage='heartbeat';
     await call('/rest/v1/nt_space?owner_id=not.is.null',{last_success:new Date().toISOString()},'PATCH');
     return Response.json(counts);
   }catch(err){
     return Response.json({stage,code:/^[0-9]{3}$/.test(err.message)?err.message:'failed'},{status:stage==='authorization'?403:503});
   }
 };
}
