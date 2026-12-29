import test from 'node:test';
import assert from 'node:assert/strict';
import {project,handle} from './staff-api.mjs';
const data={'nakliye.preview.v1':JSON.stringify({orders:[{code:'A',amount:999,notes:'private'},{code:'B',archived:true}],carriers:[{name:'C',iban:'private'}]})};
test('Operasyon verileri finans ve banka bilgisi içermez',()=>{
 assert.equal(project(data,'orders').length,1);
 for(const k of ['overview','orders','trips','customers','carriers','drivers','fleet','branches','loading','agenda','reports','map'])assert.doesNotMatch(JSON.stringify(project(data,k)),/999|private/);
 assert.equal(project(data,'finance')[0].amount,999);
});
test('Çalışan ve yönetici ayrımı',async t=>{
 let account='staff',enabled=true,reads=0;
 t.mock.method(globalThis,'fetch',async u=>{
   if(u.endsWith('/auth/v1/user'))return Response.json({id:account});
   if(u.includes('owner_id=eq.'))return Response.json(account==='owner'?[{company:'a'}]:[]);
   if(u.includes('enabled=eq.true'))return Response.json(enabled?[{company:'a',screens:['orders']}]:[]);
   if(u.endsWith('select=data&company=eq.a')){reads++;return Response.json([{data}])}
   if(u.includes('order=username'))return Response.json([]);
   throw Error();
 });
 const call=(action,page,headers={Authorization:'Bearer demo'})=>handle(new Request('https://example.com/',{method:'POST',headers,body:JSON.stringify({action,page})}),'https://example.com','demo');
 assert.equal((await call('list',null,{})).status,401);
 for(const op of ['create','list','edit'])assert.equal((await call(op)).status,403);
 assert.equal((await call('read','finance')).status,403);
 assert.equal(reads,0);
 assert.equal((await (await call('read','orders')).json()).rows[0].code,'A');
 enabled=false;
 assert.equal((await call('read','orders')).status,403);
 assert.equal(reads,1);
 account='owner';
 assert.equal((await call('list')).status,200);
});
