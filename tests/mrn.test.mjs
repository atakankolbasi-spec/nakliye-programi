import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRows,normalize,valid,alertFor,proofFor} from '../src/mrn-model.js';
const a='Transit\tTurkey\t19/04/2026 - 12:00\tReleased at Departure';
const b='Transit Romania 20/04/2026 - 11:00 Control Results sent by office of Destination';
test('UTC ordering, translation and repeated paste',()=>{
 const rows=parseRows([b,a,b].join('\n'));
 assert.equal(rows.length,2);
 assert.deepEqual(parseRows(a,rows),rows);
 assert.equal(rows[0].country,'TÜRKİYE');
 assert.equal(rows[1].state,'KONTROL SONUÇLARI GÖNDERİLDİ');
 assert.equal(alertFor({events:rows}),'SÜRE GİRİLMEDİ');
});
test('reject invalid rows and dates without modifying history',()=>{
 const rows=parseRows(a);
 for(const line of ['Export France',a.replace('19/04','31/04'),a.replace('12:00','24:00'),''])assert.throws(()=>parseRows(line,rows));
 assert.equal(rows.length,1);
 assert.equal(parseRows(a.replace('Released at Departure','Unknown state'))[0].state,'UNKNOWN STATE');
});
test('MRN format',()=>{
 assert.ok(valid(normalize('26tr demo0000000001')));
 assert.ok(!valid('26TR123'));
});
test('UTC alert boundaries and manual evidence',()=>{
 const now=Date.parse('2026-01-01T00:00Z');
 for(const h of [6,12,24,48])assert.equal(alertFor({due:new Date(now+h*36e5).toISOString().slice(0,16)},now),'SON '+h+' SAAT');
 assert.equal(alertFor({due:'2026-01-01T00:00'},now),'SÜRE DOLDU');
 assert.throws(()=>proofFor('2026-01-02T00:00','TEST',now));
 assert.throws(()=>proofFor('2025-01-01T00:00',' ',now));
 assert.equal(proofFor('',''),null);
 assert.equal(alertFor({proof:proofFor('2025-01-01T00:00','TEST',now)},now),'İBRA TEYİDİ GİRİLDİ');
});