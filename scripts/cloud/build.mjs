// Separate output keeps the local demo offline. Only the public project configuration is bundled.
import {readFile,writeFile,readdir,cp,mkdir} from 'node:fs/promises';
const out='../nt-cloud-web/dist/';
await mkdir(out,{recursive:true});
await cp('dist',out,{recursive:true,filter:f=>!f.endsWith('nt-public.js')});
const read=async f=>(await readFile(f,'utf8')).replaceAll('\r','');
const config=JSON.parse(await read('../nt-public.json'));
if(!config.key.startsWith('sb_publishable_')||!config.alias.endsWith('@example.com'))throw Error();
await writeFile(out+'src/nt-public.js','export const {url,key,alias}='+JSON.stringify(config)+';');
await cp('scripts/cloud/bridge.js',out+'src/bridge.js');
await cp('scripts/cloud/staff.js',out+'src/staff.js');
for(const name of await readdir(out+'src')){
 if(!name.endsWith('.js')||name==='bridge.js')continue;
 const file=out+'src/'+name;
 let s=await read(file);
 if(name==='mrn-watch.js')s="export {background} from './bridge.js';export function registerExisting(){}";
 if(name==='telefon.js')s=s.replace('async function cloudSession(){return null}',"import {cloudSession,phoneRecord} from './bridge.js';")
   .replace("await api('nt_watch?id=eq.'+encodeURIComponent(d.id),'PATCH',{active:!d.active});","await phoneRecord(d.mrn,d.kind,!d.active);")
   .replace("await api('nt_watch','POST',{company,branch,kind:$('kind').value,mrn});","await phoneRecord(mrn,$('kind').value,true,true);")
   .replace("await load();\n $('remote')","await load();\n $('remote')");
 if(name==='loading-hub.js')s=s.replace('Object.keys(localStorage)','Object.keys(localStorage.keysForCloud())');
 if(name==='data.js')s=s.replace("if(companyId==='demo-b') for", "workspace.branches=[{id:'b1',name:'MERKEZ',city:'MERKEZ',archived:false}];for");
 if(name==='app.js')s=s.replace(/const COMPANIES = .*?;/,"const COMPANIES = {'demo-a':'MERKEZ'};")
   .replace(/function companyDialog\(\) \{[\s\S]*?\n\}/,"function companyDialog(){location.href='./telefon.html'}")
   .replaceAll('ÖRNEK FİRMA SEÇ','TELEFON BİLDİRİMLERİ')
   .replace(/İKİ ÖRNEK FİRMANIN[\s\S]*?KALICI KAYIT SİLME İŞLEMİ YOKTUR\./,'MERKEZ · BULUT KAYDI AÇIK. EŞ ZAMANLI DÜZENLEME YERİNE GÜNCEL KAYDI AÇIN.')
   .replace('YALNIZCA ÖRNEK VERİ KULLANIN. KAYITLAR BU TARAYICIDA TUTULUR. GERÇEK FİRMA GİRİŞİ, E-FATURA VE CANLI GPS YOKTUR.', 'BULUT KAYDI AÇIK · E-FATURA VE CANLI GPS BAĞLI DEĞİL.')
   .replace('ÖRNEK ÇALIŞMA ALANI <b>·</b> KAYITLAR BU TARAYICIDA TUTULUR','MERKEZ <b>·</b> BULUT TAKİBİ')
   .replaceAll('YALNIZCA BU TARAYICIYA KAYDEDİLİR','BULUT DURUMUNU ÜST ÇUBUKTAN KONTROL EDİN')
   .replaceAll('YEREL ÖNİZLEME','BULUT KAYDI');
 if(name==='mrn.js'){
   s=s.replace(/const sample=\{[\s\S]*?\}\;\nconst company=/,"const sample={number:'',events:[]};\nconst company=")
    .replace("if(!trips.length) throw Error('ÖNCE BİR SEFER OLUŞTURUN.');","trips.push({id:'general',code:'MERKEZ',origin:'SEFERSİZ',destination:'TRANSİT'});")
    .replace("trip(r.trip)?.code||'SEFER BULUNAMADI'","(r.trip==='general'?'SEFERSİZ':trip(r.trip)?.code)||'SEFER BULUNAMADI'")
    .replace("const label=r=>[","const label=r=>r===sample?'YENİ TAKİP':[").replace("demo||r.example?'ÖRNEK VERİ'","demo||r.example?'BULUT TAKİBİ'")
    .replace("demo?'ÖRNEĞİ SEFERE EKLE'","demo?'YENİ MRN'").replace("return edit(r);","return edit(demo?null:r);")
    .replace(/ async function refresh\(\)\{[\s\S]*? \$\('refresh'\).onclick=refresh;/," function tick(){}\n function refresh(){return monitor('poll')}\n $('refresh').onclick=refresh;")
    .replace('AB’DEN GÜNCELLEYİN VEYA SONUÇ EKLEYİN.','YENİ MRN EKLEYİN. İLK SORGU SIRADAKİ TURDA YAPILIR.')
    .replace("events:x.rows?parseRows(x.rows,r.events,true):r.events","events:x.history?.length?mergeEvents(r.events,x.history):r.events")
    .replace(" const pending=",` function mergeEvents(old,remote){
      const all=new Map();
      for(const e of [...old,...remote])all.set([e.utc,e.country,e.raw.toLowerCase()].join('|'),e);
      return [...all.values()].sort((a,b)=>a.utc.localeCompare(b.utc));
   }
   const pending=`)
    .replace("if(next.auto&&!next.proof) refresh();","")
    .replace("$('copy').disabled=demo;", "$('copy').disabled=demo;");
 }
 if(s.includes('localStorage'))s="import {storage as localStorage} from './bridge.js';\n"+s;
 await writeFile(file,s);
}
const f=out+'mrn.html';
await writeFile(f,(await read(f)).replace('AB’DEN GÜNCELLE','BULUTTAN YENİLE')
 .replace(/TARAYICI KAPANSA DA[\s\S]*?KAPSAM DIŞIDIR\./,'SUNUCU 30 DAKİKADA BİR SORGULAR. DEĞİŞİKLİKLER BİLDİRİM İZNİ VERDİĞİNİZ TELEFONLARA GÖNDERİLİR.')
 .replace(/YEREL DENEME · [\s\S]*?AB SORGUSU/,'BULUTTA KAYIT · AB SORGUSU')
 .replace('YEREL TAKİP AÇIKKEN TARAYICI KAPANSA DA','BİLGİSAYAR KAPALIYKEN DE'));
console.log('PRIVATE BUILD READY');
