import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {assignments,dispatch,companyKey} from '../src/dispatch.js';
import {totals} from '../src/domain.js';

test('driver expenses reduce executor and company profit once, preserve owner and original',()=>{
 const data=seed();
 const next=dispatch(data,'d1','t1','expense',{category:'YAKIT',amount:10,currency:'EUR'});
 for(const branch of ['ALL','ANKARA','İSTANBUL']){
  assert.equal(totals(data,{branch}).profit-totals(next,{branch}).profit,branch==='İSTANBUL'?0:450);
 }
 assert.equal(data.expenses.length,0);
 assert.throws(()=>dispatch(data,'d2','t1','pause'));
 assert.throws(()=>assignments(seed('demo-b'),'d1'));
 assert.throws(()=>companyKey('other'));
 assert.notEqual(companyKey('demo-a'),companyKey('demo-b'));
});
test('message is scoped to the trip and incomplete evidence blocks closure',()=>{
 const data=dispatch(seed(),'d1','t1','message','örnek');
 assert.equal(data.trips[0].messages[0].text,'ÖRNEK');
 assert.equal(data.trips[1].messages,undefined);
 assert.throws(()=>dispatch(data,'d1','t1','message','  '));
 const arrived=dispatch(data,'d1','t1','arrive');
 assert.throws(()=>dispatch(arrived,'d1','t1','finish'));
});
