import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {recordPayment} from '../src/records.js';
import {statement} from '../src/statement.js';
test('MÜŞTERİ EKSTRESİ · AÇILIŞ İKİ KEZ SAYILMAZ',()=>{
 const d=seed();
 recordPayment(d,{referenceId:'o1',amount:22.63,method:'NAKİT',date:d.orders[0].date,side:'customer'});
 const x=statement(d,'İSTANBUL','customer','c1');
 assert.equal(x.lines.filter(r=>r.title==='KAYITTA ÖDENMİŞ')[0].payment,10000);
 assert.deepEqual(x.totals.EUR,{amount:28000,paid:10022.63,balance:17977.37});
 assert.equal(x.lines.at(-1).balance,17977.37);
 assert.deepEqual(statement(d,'MERSİN','customer','c1').lines,[]);
});
test('TAŞIYICI EKSTRESİ · YÜRÜTEN ŞUBE VE ÖDEME',()=>{
 const d=seed(),t=d.trips[1];
 recordPayment(d,{referenceId:t.id,amount:47.5,method:'BANKA',date:t.date,side:'carrier'});
 const x=statement(d,t.executor,'carrier','k1');
 assert.equal(x.totals.TRY.balance,t.cost-47.5);
 assert.equal(x.lines.at(-1).balance,t.cost-47.5);
 assert.deepEqual(statement(seed('demo-b'),'ALL','carrier','k1').lines,[]);
});