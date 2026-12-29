import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup} from '../scripts/mrn-query.mjs';
import {parseRows} from '../src/mrn-model.js';
const id='26TRDEMO0000000001';
const markup='<p>1 result matches your search</p><table><tr><th>MRN type</th></tr><tr><td>Transit</td><td>Romania</td><td>06/05/2026&nbsp;- 12:35</td><td><b>Control Results sent by office of Destination</b></td><td></td></tr></table>';
const reply=html=>async()=>new Response(html);
test('only MRN and language go to Commission, movement keeps provenance',async()=>{
 const result=await lookup(id,async url=>{
   assert.equal(url.origin+url.pathname,'https://ec.europa.eu/taxation_customs/dds2/mrn/mrn_list.jsp');
   assert.deepEqual([...url.searchParams],[['Lang','en'],['MRN',id]]);
   return new Response(markup);
 });
 assert.equal(result.status,'ok');
 const rows=parseRows(result.rows,[],true);
 assert.equal(rows[0].state,'KONTROL SONUÇLARI GÖNDERİLDİ');
 assert.equal(parseRows(result.rows,rows)[0].ab,true);
});
test('distinguish missing, throttled, malformed, partial and unavailable',async()=>{
 assert.equal((await lookup(id,reply('No information found that satisfies the request.'))).status,'empty');
 for(const html of ['<p>login</p>',markup.replace('1 result','2 results'),markup.replace('Transit','Export'),markup+'<a href="?MRN=26TRDEMO0000000011">link</a>'])
   assert.equal((await lookup(id,reply(html))).status,'format');
 assert.equal((await lookup(id,async()=>new Response('',{status:429}))).status,'busy');
 assert.equal((await lookup(id,async()=>{throw Error()})).status,'offline');
 assert.equal((await lookup('bad',reply(markup))).status,'invalid');
});