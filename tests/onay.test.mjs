import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/data.js';
import {dispatch} from '../src/dispatch.js';
import {totals} from '../src/domain.js';
import {decideExpense,totalTripCost} from '../src/records.js';

const FIS='data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const gider=(ek={})=>dispatch(seed(),'d1','t1','expense',{category:'YAKIT',amount:10,currency:'EUR',...ek});

test('sürücünün gideri onay bekler; fiş fotoğrafı giderle saklanır',()=>{
 const x=gider({receipt:FIS}).expenses[0];
 assert.equal(x.pending,true);
 assert.equal(x.receipt,FIS);
 assert.equal(gider().expenses[0].receipt,undefined,'fiş zorunlu değil');
});
test('geçersiz fiş görseli kabul edilmez',()=>{
 for(const kotu of ['javascript:alert(1)','data:text/html;base64,AAAA','data:image/jpeg;base64,'+'A'.repeat(850001),'<img>'])
  assert.throws(()=>gider({receipt:kotu}),/GEÇERSİZ GÖRSEL/);
});
test('merkez onaylar: gider hesapta kalır, onay bekleme kalkar',()=>{
 const data=gider(),id=data.expenses[0].id,once=totalTripCost(data,data.trips[0],'TRY');
 decideExpense(data,id,true);
 assert.equal(data.expenses[0].pending,false);
 assert.equal(data.expenses[0].rejected,undefined);
 assert.equal(totalTripCost(data,data.trips[0],'TRY'),once);
 assert.match(data.activity[0].text,/ONAYLANDI/);
});
test('merkez reddeder: gider silinmez ama sefer ve şube hesabından düşer',()=>{
 const temel=seed(),data=gider(),id=data.expenses[0].id;
 decideExpense(data,id,false);
 assert.equal(data.expenses.length,1,'kayıt silinmez');
 assert.equal(data.expenses[0].rejected,true);
 assert.equal(totalTripCost(data,data.trips[0],'TRY'),totalTripCost(temel,temel.trips[0],'TRY'));
 for(const branch of ['ALL','ANKARA','İSTANBUL'])assert.equal(totals(data,{branch}).profit,totals(temel,{branch}).profit);
 assert.match(data.activity[0].text,/REDDEDİLDİ/);
});
test('yalnızca onay bekleyen gider karara bağlanır',()=>{
 const data=gider(),id=data.expenses[0].id;
 decideExpense(data,id,true);
 assert.throws(()=>decideExpense(data,id,false),/ONAY BEKLEYEN/);
 assert.throws(()=>decideExpense(data,'yok',true),/ONAY BEKLEYEN/);
});
