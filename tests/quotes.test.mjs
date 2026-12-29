import {test} from 'node:test';
import assert from 'node:assert/strict';
import {price,linkOrder} from '../src/quotes.js';
import {seed} from '../src/data.js';
import {cashSummary,performance} from '../src/agenda-model.js';
import {isoToday} from '../src/domain.js';
test('HEDEF MARJ VE GEÇERLİ TEKLİFTEN TEK SİPARİŞ',()=>{
 assert.deepEqual(price({margin:20,freight:700,fuel:100}),{amount:1000,profit:200,cost:800});
 assert.equal(price({margin:15,extra:100}).amount,117.65);
 assert.throws(()=>price({margin:100,freight:20}));
 assert.throws(()=>price({margin:10,freight:-1,extra:50}));
 const data=seed(),order=data.orders[0];
 data.quotes=[{...order,id:'q1',until:isoToday()}];
 assert.throws(()=>linkOrder(data,'q1',{...order,amount:12}));
 linkOrder(data,'q1',order);
 assert.throws(()=>linkOrder(data,'q1',order));
});
test('NAKİT PLANI · KURLAR KARIŞMAZ, TARİHSİZLER NETE GİRMEZ',()=>{
 const x={type:'customer',currency:'EUR',date:isoToday(),balance:100};
 const cash=cashSummary([x,{...x,type:'carrier',balance:32.56},{...x,date:'',type:'carrier'},{...x,currency:'USD'}]);
 assert.deepEqual(cash.map(c=>[c.currency,c.net,c.undated]),[['EUR',67.44,100],['USD',100,0]]);
});
test('GÜZERGÂH VE TAŞIYICI KIRILIMLARINDA TOPLAM KÂR AYNI',()=>{
 const values=['drivers','vehicles','routes','lanes','source'].map(k=>performance(seed(),'ALL','TRY',k,'ALL').reduce((s,x)=>s+x.profit,0));
 assert.equal(new Set(values).size,1);
});