import {test} from 'node:test';
import assert from 'node:assert/strict';
import {run,pushOrigin,handler} from '../scripts/cloud/worker.mjs';
test('kurulum yokken kapalı ve hiçbir dış bağlantı yok',async()=>{
 let calls=0;
 const r=await handler({},()=>calls++)(new Request('https://example.invalid/',{method:'POST'}));
 assert.equal(r.status,403);
 assert.equal(calls,0);
});
test('bildirim hedefi kısıtlı',()=>{
 for(const host of ['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com'])
   assert.equal(pushOrigin('https://'+host+'/test'),'https://'+host);
 for(const host of ['http://web.push.apple.com/','https://fcm.googleapis.com.invalid/','https://example.invalid/'])
   assert.throws(()=>pushOrigin(host));
});
test('iki transit, eski kayıtları koru, tekrarları atla ve telefon yanıtını kaydet',async()=>{
 const changes=[],queue=[];
 const rpc=async(name,data)=>{
   if(name==='nt_pick')return [1,2].map(id=>({id,events:[],mrn:id,lease:id}));
   if(name==='nt_save')changes.push(data);
   if(name==='nt_send_pick')return [1,2,3].map(device=>({device,endpoint:device,lease:device,change_id:1}));
   if(name==='nt_sent')queue.push(data);
 };
 const line='Transit Romania 01/02/2026 - 12:00 Arrived at Destination';
 const result=await run({rpc,delay:async()=>{},query:async id=>id===1?{status:'ok',rows:line+'\n'+line}:{status:'offline'},
   send:async d=>{if(d===1)throw Error();return d===2?'gone':'accepted'}});
 assert.deepEqual(result,{checked:2,accepted:1});
 assert.equal(changes[0].p_events.length,1);
 assert.equal(changes[0].p_events[0].state,'VARIŞ BİLDİRİLDİ');
 assert.equal(changes[1].p_result,'offline');
 assert.deepEqual(queue.map(x=>x.p_result).sort(),['accepted','gone','retry']);
});
test('kaynak sınır bildirince o turu durdur',async()=>{
 const result=await run({rpc:async name=>name==='nt_pick'?[{},{}]:[],query:async()=>({status:'busy'})});
 assert.equal(result.checked,1);
});