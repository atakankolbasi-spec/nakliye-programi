export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const val=v=>esc(v||'—');
const num=(v,n=0)=>v==null?'—':v.toLocaleString('tr-TR',{minimumFractionDigits:n,maximumFractionDigits:n});
const date=v=>v?esc(v.split('-').reverse().join('.')):'—';
const tag=(name,value)=>`<div><small>${name}</small><b>${val(value)}</b></div>`;
const field=(n,k,v)=>`<div><label><i>${n}</i>${k}</label>${v}</div>`;
const sign=(n,k,v='AD SOYAD / İMZA')=>field(n,k,`<small>${v}</small>`);
function page(m,cmr,ref,content,i,total){
 return `<article class="${cmr?'cmr':'ladelist'}"><div class="paper-content">
 <header><div><b><svg viewBox="0 0 120 44"><path fill="#edc588" d="M2 40 Q38 9 117 2 Q62 12 33 35 Z M46 40 Q74 15 118 3 Q81 22 71 40Z"/></svg>${esc(m.company)}</b><small>NAKLİYE VE LOJİSTİK</small></div>
 <div><b>${cmr?'CMR':'LADELIST'}</b><small>${cmr?'ULUSLARARASI TAŞIMA SENEDİ':'YÜKLEME LİSTESİ'}</small></div></header>
 <div class="bar"><span>${esc(ref)}　 /　 ${esc(m.t.code)}　 /　 SEFER TARİHİ ${date(m.t.date)}</span><b>ÖRNEK • GERÇEK SEVKTE KULLANILMAZ</b></div>
 ${content}</div><footer><span>${esc(m.company)}　 /　 ${esc(ref)}</span><span>TASLAK　 •　 ${i} / ${total}</span></footer></article>`;
}
export function ladelist(m){
 const {t,rows,vehicle:v,totals}=m;
 const pages=Math.ceil(rows.length/5);
 const measures=r=>[num(r.pallets),num(r.kg),num(r.volume,2),num(r.ldm,2)];
 const color=r=>'c'+((Number(r.seq)-1)%4+1);
 return Array.from({length:pages},(_,i)=>{
   const group=rows.slice(i*5,i*5+5);
   const slots=group.reduce((s,r)=>s+(r.pallets??0),0);
   const compact=slots>33||group.some(r=>!r.pallets);
   return page(m,false,m.ll,`
   <div class="row route"><div><small>${rows.length>1?'PARSİYEL':esc(rows[0].o.type)} • ${rows.length} GÖNDERİ</small>
   <h1>${esc(t.origin)} <span>→</span> ${esc(t.destination)}</h1></div>
   ${tag('ÇEKİCİ',v?.plate)}${tag('DORSE',v?.trailer)}${tag('SÜRÜCÜ',m.driver)}${tag('YÜRÜTEN ŞUBE',t.executor)}</div>
   <h2>01　 GÖNDERİLER • SEFERDEKİ SİPARİŞ SIRASI</h2>
   <table><thead><tr>${['SIRA','CMR NO','SİPARİŞ','GÖNDERİCİ','ALICI','YÜKLEME','TESLİM','BOŞALTMA','MALIN CİNSİ','PALET','BRÜT KG','M³','LDM'].map(k=>'<th>'+k+'</th>').join('')}</tr></thead>
   <tbody>${group.map(r=>'<tr>'+[r.seq,r.cmr,r.o.code,r.p.sender,r.p.receiver,r.o.origin,r.o.destination,r.p.stop,r.p.goods,...measures(r)].map((v,j)=>'<td class="'+(j===0?color(r):'')+'">'+val(v)+'</td>').join('')+'</tr>').join('')}</tbody>
   <tfoot><tr><td colspan="9">SEFER TOPLAMI　 /　 ${rows.length} GÖNDERİ</td>${measures(totals).map(x=>'<td>'+x+'</td>').join('')}</tr></tfoot></table>
   <div class="boxes"><div><h2>02　 PALET DAĞILIMI</h2>
   <div class="slots" style="grid-template-columns:repeat(${compact?group.length:slots},1fr)">${group.map(r=>('<b class="'+color(r)+'">'+r.seq+(compact?' • '+num(r.pallets)+' PLT':'')+'</b>').repeat(compact?1:r.pallets)).join('')}</div>
   <p class="note">NUMARALAR GÖNDERİ SIRASIDIR. LDM • 2,40 M İÇ GENİŞLİK, TEK KAT.<br>— BİLGİ EKSİK • EKSİK ÖLÇÜLERDE İLGİLİ TOPLAM HESAPLANMAZ.</p></div>
   <div><h2>03　 BOŞALTMA SIRASI ${pages>1?'• BU SAYFA':''}</h2><div class="stop">${group.slice().sort((a,b)=>(a.p.stop??Infinity)-(b.p.stop??Infinity)).map(r=>`<div class="${color(r)}"><small>${val(r.p.stop)} • ${num(r.pallets)} PLT</small>${esc(r.o.destination)}</div>`).join('')}</div></div></div>
   <section class="sign">${['HAZIRLAYAN','DEPO SORUMLUSU','SÜRÜCÜ'].map(k=>sign('',k)).join('')}</section>`,i+1,pages);
 }).join('');
}
export function cmrPage(m,r){
 const {p,o}=r;
 const amount=new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(o.amount)+' '+esc(o.currency);
 const party=(name,address)=>'<b>'+val(name)+'</b><br>'+val(address);
 return page(m,true,'CMR '+r.cmr,`<section>
 ${field(1,'GÖNDERİCİ / ABSENDER',party(p.sender,p.senderAddress))}
 ${field('','GÖNDERİ REFERANSI','<b>'+esc(o.code)+' / '+esc(m.ll)+' • SATIR '+r.seq+'</b><p class="note">AKSİNE BİR HÜKÜM BULUNSA DA BU TAŞIMA CMR SÖZLEŞMESİNE TABİDİR.</p>')}
 ${field(2,'ALICI / EMPFÄNGER',party(p.receiver,p.receiverAddress))}
 ${field(16,'TAŞIYICI / FRACHTFÜHRER',party(m.carrier,m.carrierAddress)+'<br>'+val(m.vehicle?.plate)+' / '+val(m.vehicle?.trailer))}
 ${field(3,'TESLİM YERİ / AUSLIEFERUNGSORT',val(o.destination)+' • '+val(p.unloading))}
 ${field(17,'SONRAKİ TAŞIYICILAR / NACHFOLGENDE FRACHTFÜHRER',val(p.successor))}
 ${field(4,'YÜKÜ TESLİM ALMA YERİ VE TARİHİ / ÜBERNAHME',val(o.origin)+' • '+val(p.loading)+'<br>'+date(p.pickup))}
 ${field(18,'TAŞIYICI ÇEKİNCELERİ / VORBEHALTE',val(p.reserve))}
 <div class="wide"><label><i>5</i> EKLİ BELGELER / BEIGEFÜGTE DOKUMENTE</label>${val(p.documents)}</div></section>
 <section class="tight" style="grid-template-columns:1.2fr .65fr .95fr 1.55fr 1.05fr .9fr .82fr">
 ${[[6,'İŞARET',p.marks],[7,'PALET',r.pallets],[8,'AMBALAJ',p.packing],[9,'MALIN CİNSİ',p.goods],[10,'GTİP',p.tariff],[11,'BRÜT KG',num(r.kg)],[12,'M³',num(r.volume,2)]].map(([n,k,v])=>field(n,k,val(v))).join('')}
 <div class="wide label">${num(r.pallets)} PALET　 •　 ${[p.length,p.width,p.height].map(val).join(' × ')} CM　 •　 ${num(r.ldm,2)} LDM　 •　 ${esc(o.code)}</div></section>
 <section>${field(13,'GÖNDERİCİ TALİMATLARI / ANWEISUNGEN',val(p.instructions))}
 ${field(19,'ÖZEL ANLAŞMALAR / VEREINBARUNGEN',val(p.agreement))}
 <div>${field(14,'NAVLUN ÖDEMESİ / FRACHTZAHLUNG',val(p.payment))}${field(15,'KAPIDA TAHSİLAT / NACHNAHME',val(p.cod))}</div>
 ${field(20,'ÜCRETLER / KOSTEN',m.t.showFreight?'<div class="line">NAVLUN <b>'+amount+'</b></div>':'—')}
 <div class="wide"><label><i>21</i> DÜZENLEME YERİ VE TARİHİ / AUSGESTELLT IN</label>${val(p.issue)} • ${date(p.issueDate)}</div></section>
 <section class="sign">${sign(22,'GÖNDERİCİ / ABSENDER','KAŞE VE İMZA')}${sign(23,'TAŞIYICI / FRACHTFÜHRER','KAŞE VE İMZA')}${sign(24,'TESLİM ALAN / EMPFÄNGER','TARİH • SAAT • KAŞE VE İMZA')}</section>`,1,1);
}
