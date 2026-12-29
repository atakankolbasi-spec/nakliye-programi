import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatch} from '../scripts/mrn-watch.mjs';
import {watchItems} from '../src/mrn-watch.js';
const scope='demo-a:'+'a'.repeat(36);
const number='26TRDEMO0000000001';
const second='26TRDEMO0000000002';
const items=[{number,kind:'T1'},{number:second,kind:'T2'}];
const first='Transit Turkey 01/02/2026 - 08:00 Released at Departure';
const last='Transit Romania 02/02/2026 - 10:15 Arrived at Destination';
test('açık T1/T2 · yinelenen, örnek, arşiv, elle takip ve ibra hariç',()=>{
 const border=items.map(x=>({type:'border',doc:x.kind,mrn:x.number}));
 for(const flag of [{proof:{}},{archived:true},{example:true},{auto:false}]){
   assert.deepEqual(watchItems([{...items[0],...flag}],border),[items[1]]);
 }
 assert.equal(watchItems([{...items[0],events:[]}],border).length,2);
});
test('background rotation, empty and failed queries, deduplication, separate firms, acknowledgement',async()=>{
 let time=Date.now(),result={status:'ok',rows:first};
 const sent=[],calls=[];
 const w=createWatch({now:()=>time,notify:async(...args)=>{sent.push(args);return true},query:async n=>{calls.push(n);return result}});
 w.sync({scope,items});
 const cycle=async()=>{time+=1801000;await w.step();await w.step()};
 await cycle();
 assert.deepEqual(calls,[number,second]);
 assert.equal(sent.length,0);
 result={status:'offline'};await cycle();
 result={status:'empty'};await cycle();
 assert.equal(w.sync({scope}).items[0].rows,first);
 result={status:'ok',rows:last};await cycle();await cycle();
 assert.deepEqual(sent,[['T1','0001'],['T2','0002']]);
 assert.equal(w.sync({scope}).notes.length,2);
 assert.equal(w.sync({scope:scope.replace('demo-a','demo-b')}).notes.length,0);
 assert.equal(w.sync({scope,ack:1}).notes.length,1);
 assert.equal(w.sync({scope,ack:2,items:[]}).notes.length,0);
 await cycle();assert.equal(calls.length,10);
});
test('cancel in-flight lookup, throttle and recover without losing prior data',async()=>{
 let finish,time=Date.now(),calls=0;
 const w=createWatch({now:()=>time,query:()=>{calls++;return new Promise(resolve=>finish=resolve)}});
 w.sync({scope,items});time+=30000;
 const op=w.step();
 w.sync({scope,items:[items[1]]});
 finish({status:'ok',rows:first});await op;
 assert.deepEqual(w.sync({scope}).items.map(x=>x.number),[second]);
 const op2=w.step();finish({status:'busy'});await op2;
 w.sync({scope,items});time+=30000;await w.step();assert.equal(calls,2);
});
test('manual updates also generate one background alert',async()=>{
 const w=createWatch({notify:async()=>true});
 const send=(offset,state)=>w.sync({scope,items:[{number,kind:'T1',status:'ok',checked:new Date(Date.now()+offset).toISOString(),last:{utc:'2026-02-03T10:00Z',state,country:'TÜRKİYE'}}]});
 assert.equal(send(-1000,'A').notes.length,0);
 assert.equal(send(0,'B').notes.length,1);
 assert.equal(send(1000,'B').notes.length,1);
});