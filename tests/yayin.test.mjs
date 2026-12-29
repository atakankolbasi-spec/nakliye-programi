import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,rm,access} from 'node:fs/promises';
const calistir=promisify(execFile);
const ORTAM={NT_URL:'https://ornekproje.supabase.co',NT_KEY:'sb_publishable_ORNEK',NT_ALIAS:'yonetici@example.com'};
import {createServer} from 'node:http';
const yayin=(ortam,cikti)=>calistir(process.execPath,['scripts/cloud/yayin.mjs',cikti],{env:{PATH:process.env.PATH,NT_KAYNAK:'http://127.0.0.1:9/yok',...ortam}});

test('ayarlar verilince site kopyalanır ve giriş ayarı yazılır',async()=>{
 const cikti='test-results/yayin-a';await rm(cikti,{recursive:true,force:true});
 await yayin(ORTAM,cikti);
 const {url,key,alias}=await import('../'+cikti+'/src/nt-public.js?'+Date.now());
 assert.deepEqual({url,key,alias},{url:ORTAM.NT_URL,key:ORTAM.NT_KEY,alias:ORTAM.NT_ALIAS});
 await access(cikti+'/index.html');await access(cikti+'/surucu.html');await access(cikti+'/src/app.js');
 assert.match(await readFile('site/src/nt-public.js','utf8'),/example\.supabase\.co/,'depodaki örnek ayar değişmemeli');
});
test('eksik ayarda yayın durur ve hangi ayarın eksik olduğunu söyler',async()=>{
 await assert.rejects(yayin({...ORTAM,NT_ALIAS:''},'test-results/yayin-b'),/NT_ALIAS/);
 await assert.rejects(access('test-results/yayin-b/index.html'));
});
test('gizli anahtar ya da yanlış adres kabul edilmez; hata mesajında değer görünmez',async()=>{
 for(const [ad,deger] of [['NT_KEY','sb_secret_COKGIZLI'],['NT_KEY','eyJhbGciOiJIUzI1NiJ9.COKGIZLI.x'],['NT_URL','http://ornekproje.supabase.co'],['NT_URL','https://baska.example.com'],['NT_ALIAS','eposta-degil']]){
   const hata=await yayin({...ORTAM,[ad]:deger},'test-results/yayin-c').then(()=>null,e=>e);
   assert.ok(hata,ad+' kabul edilmemeli');assert.match(hata.stderr,new RegExp(ad));assert.doesNotMatch(hata.stderr+hata.stdout,/COKGIZLI/);
 }
});
test('değişkenler hiç yoksa giriş ayarı yayındaki siteden alınır ve aynı kurallardan geçer',async()=>{
 let govde='export const {url,key,alias}='+JSON.stringify({key:ORTAM.NT_KEY,alias:ORTAM.NT_ALIAS,url:ORTAM.NT_URL})+';';
 const sunucu=createServer((q,r)=>r.end(govde)).listen(0);const kaynak='http://127.0.0.1:'+sunucu.address().port+'/src/nt-public.js';
 try{
   const cikti='test-results/yayin-d';await rm(cikti,{recursive:true,force:true});
   await yayin({NT_KAYNAK:kaynak},cikti);
   const {url,key,alias}=await import('../'+cikti+'/src/nt-public.js?'+Date.now());
   assert.deepEqual({url,key,alias},{url:ORTAM.NT_URL,key:ORTAM.NT_KEY,alias:ORTAM.NT_ALIAS});
   govde='export const {url,key,alias}={"key":"sb_secret_COKGIZLI","alias":"a@example.com","url":"https://x.supabase.co"};';
   const hata=await yayin({NT_KAYNAK:kaynak},'test-results/yayin-e').then(()=>null,e=>e);
   assert.ok(hata);assert.match(hata.stderr,/NT_KEY/);assert.doesNotMatch(hata.stderr+hata.stdout,/COKGIZLI/);
   govde='<html>bulunamadı</html>';
   await assert.rejects(yayin({NT_KAYNAK:kaynak},'test-results/yayin-f'),/NT_URL/);
 }finally{sunucu.close()}
});
