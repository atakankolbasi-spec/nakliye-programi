import {upper} from './domain.js';

// ZIP with UTF-8 filenames and uncompressed records, suitable for images and PDFs.
export async function makeZip(records){
 const files=[],directory=[];
 let offset=0,dirSize=0;
 const put=(size,fields)=>{
   const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
   for(const [index,value,length=2] of fields)view[length===2?'setUint16':'setUint32'](index,value,true);
   return bytes;
 };
 for(const [i,row] of records.entries()){
   const name=new TextEncoder().encode((i+1)+'-'+row.name.replace(/[^\p{L}0-9_.-]/gu,'_'));
   const data=new Uint8Array(await row.file.arrayBuffer());
   let crc=-1;
   for(const byte of data){
     crc^=byte;
     for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
   }
   const time=new Date(row.created);
   const fields=[[4,20],[6,2048],[10,(time.getHours()<<11)|(time.getMinutes()<<5)|(time.getSeconds()>>1)],[12,((time.getFullYear()-1980)<<9)|((time.getMonth()+1)<<5)|time.getDate()],[14,~crc,4],[18,data.length,4],[22,data.length,4],[26,name.length]];
   files.push(put(30,[[0,0x04034b50,4],...fields]),name,data);
   directory.push(put(46,[[0,0x02014b50,4],[4,20],...fields.map(([k,...v])=>[k+2,...v]),[42,offset,4]]),name);
   dirSize+=46+name.length;
   offset+=30+name.length+data.length;
 }
 const end=put(22,[[0,0x06054b50,4],[8,records.length],[10,records.length],[12,dirSize,4],[16,offset,4]]);
 return new Blob([...files,...directory,end],{type:'application/zip'});
}
async function documents(company,order,rows=[]){
 const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('nakliye-docs-'+company,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('docs',{keyPath:'id'}).createIndex('order','order');
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>resolve(req.result);
 });
 try{
   return await new Promise((resolve,reject)=>{
     const tx=db.transaction('docs',rows.length?'readwrite':'readonly'),store=tx.objectStore('docs');
     for(const row of rows)store.put(row);
     const result=store.index('order').getAll(order);
     tx.oncomplete=()=>resolve(result.result);
     tx.onabort=()=>reject(tx.error);
   });
 }finally{db.close()}
}
async function prepare(file,order,kind){
 if(!file.size||file.size>10485760)throw Error('HER DOSYA 1 BAYT İLE 10 MB ARASINDA OLMALI.');
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 const formats=[['application/pdf','pdf',[37,80,68,70,45]],['image/jpeg','jpg',[255,216,255]],['image/png','png',[137,80,78,71,13,10,26,10]]];
 const type=formats.find(([mime,,sig])=>file.type===mime&&sig.every((v,i)=>v===bytes[i]));
 if(!type)throw Error('YALNIZCA PDF, JPG VE PNG KABUL EDİLİR.');
 const name=file.name.replace(/\.[^.]+$/,'').slice(0,120)+'.'+type[1];
 return {id:crypto.randomUUID(),order,kind,file,name,created:Date.now(),archived:false};
}
export function archiveView({panel,data,branch,companyId,options,e,download,toast,ac}){
 const orders=data.orders.filter(x=>branch==='ALL'||x.branch===branch);
 if(!orders.length){panel.innerHTML='<p>BU ŞUBEDE SİPARİŞ YOK.</p>';return}
 const kinds=['CMR','LADELIST','TESLİM BELGESİ','FATURA','GÜMRÜK','FOTOĞRAF','DİĞER'];
 panel.innerHTML=`<div class="ac-files">
 <label>SİPARİŞ<select id="file-order">${options(orders.map(x=>[x.id,x.code+' · '+x.origin+' / '+x.destination]),ac.order)}</select></label>
 <form class="ac-bar"><label>BELGE TÜRÜ<select name="kind">${options(kinds.map(x=>[x,x]))}</select></label>
 <label>PDF, JPG, PNG · EN FAZLA 10 MB<input name="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" required></label>
 <button class="primary">BELGE EKLE</button></form>
 <p>YALNIZCA ÖRNEK DOSYA KULLANIN. BU TARAYICIDA SAKLANIR. FİRMA YEDEĞİNE DAHİL DEĞİLDİR. YEDEK İÇİN SİPARİŞ BAZINDA ZIP İNDİRİN.</p>
 <div class="ac-tools"><button id="show-files">ARŞİVİ GÖSTER</button><button id="zip-files">ZIP İNDİR</button></div>
 <p role="status"></p><div class="ac-rows"></div></div>`;
 const root=panel.firstElementChild,form=root.querySelector('form'),order=root.querySelector('#file-order'),archive=root.querySelector('#show-files'),zip=root.querySelector('#zip-files'),status=root.querySelector('[role=status]'),list=root.querySelector('.ac-rows');
 let archived=false,visible=[],running=false;
 order.onchange=()=>{ac.order=order.value;load()};
 archive.onclick=()=>{archived=!archived;archive.textContent=archived?'AKTİFLERİ GÖSTER':'ARŞİVİ GÖSTER';load()};
 zip.onclick=async()=>{
   if(visible.reduce((a,x)=>a+x.file.size,0)>104857600||visible.length>1000)return toast('ZIP SINIRI 100 MB VE 1000 DOSYA.');
   const code=orders.find(x=>x.id===order.value).code;
   try{download(await makeZip(visible),code+'.zip','application/zip')}catch{status.textContent='ZIP HAZIRLANAMADI.'}
 };
 form.onsubmit=ev=>{ev.preventDefault();load(null,true)};
 async function load(update=null,upload=false){
   if(running)return;
   running=true;
   order.disabled=archive.disabled=zip.disabled=form.querySelector('button').disabled=true;
   status.textContent='İŞLENİYOR…';
   list.innerHTML='';visible=[];
   try{
     let rows=update?[update]:[];
     if(upload){
       const files=[...form.elements.namedItem('files').files];
       if(files.length>10)throw Error('TEK SEFERDE EN FAZLA 10 DOSYA EKLEYİN.');
       rows=await Promise.all(files.map(file=>prepare(file,order.value,form.elements.kind.value)));
       archived=false;archive.textContent='ARŞİVİ GÖSTER';
     }
     const all=await documents(companyId,order.value,rows);
     if(update&&archived){archived=false;archive.textContent='ARŞİVİ GÖSTER'}
     if(upload)form.reset();
     visible=all.filter(x=>x.archived===archived).sort((a,b)=>b.created-a.created);
     status.textContent=(update?(update.archived?'ARŞİVLENDİ · ':'GERİ ALINDI · '):upload?'KAYDEDİLDİ · ':'')+visible.length+' BELGE · '+(archived?'ARŞİV':'AKTİF');
     list.innerHTML=visible.map(row=>`<article><div><small>${row.kind} · ${new Date(row.created).toLocaleDateString('tr-TR')}</small>${e(upper(row.name))}</div>
     <div>${Math.ceil(row.file.size/1024)} KB</div>
     <div class="ac-tools">${row.file.type.startsWith('image/')?'<button data-preview>ÖNİZLE</button>':''}<button data-download>İNDİR</button></div>
     <button data-archive>${archived?'GERİ AL':'ARŞİVLE'}</button></article>`).join('');
     list.querySelectorAll('article').forEach((el,i)=>{
       const row=visible[i];
       el.querySelector('[data-download]').onclick=()=>download(row.file,row.name,row.file.type);
       el.querySelector('[data-archive]').onclick=()=>load({...row,archived:!archived});
       const preview=el.querySelector('[data-preview]');
       if(preview)preview.onclick=()=>{
         const img=el.querySelector('img');
         if(img){img.hidden=!img.hidden;return}
         const picture=new Image();
         picture.alt=upper(row.name);
         const reader=new FileReader();
         reader.onload=()=>{picture.src=reader.result};
         reader.readAsDataURL(row.file);el.append(picture);
       };
     });
   }catch(err){status.textContent=err.name==='Error'?err.message:'DOSYALAR AÇILAMADI. TARAYICI ALANINI KONTROL EDİN.'}
   finally{
     running=false;order.disabled=archive.disabled=form.querySelector('button').disabled=false;
     zip.disabled=!visible.length;
   }
 }
 load();
}