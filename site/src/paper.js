import {storage as localStorage} from './bridge.js';
import {seed} from './data.js';
import {companyKey} from './dispatch.js';
import {fields,numeric,dates,shipment,updatePapers} from './paper-model.js';
import {esc,ladelist,cmrPage} from './paper-templates.js';
const $=s=>document.querySelector(s),params=new URLSearchParams(location.search);
const company=params.get('firma'),id=params.get('sefer');
let key,raw,data,m,cmr=params.get('tur')==='cmr';
function load(){
  key=companyKey(company);
  raw=localStorage.getItem(key);
  data=raw===null?seed(company):JSON.parse(raw);
  if(data.companyId!==company||data.version!==1)throw Error();
  m=shipment(data,id);
  const last=$('#orders').value;
  $('#orders').innerHTML='<option value="">TÜM CMR BELGELERİ</option>'+m.rows.map(r=>`<option value="${esc(r.o.id)}">${esc(r.o.code)} · ${esc(r.o.destination)}</option>`).join('');
  $('#orders').value=last;
  $('#tools').hidden=false;
  $('aside h1').textContent=m.t.code+' · '+m.company;
  render();
}
function fit(){
  const width=$('main').clientWidth;
  for(const article of document.querySelectorAll('article')){
    article.style.zoom=1;
    const content=article.firstElementChild;
    content.style.zoom=1;
    const available=article.querySelector('footer').offsetTop-content.offsetTop-12;
    content.style.zoom=Math.min(1,available/content.offsetHeight);
    article.style.zoom=Math.min(1,width/article.offsetWidth);
  }
}
function render(){
  const selected=$('#orders').value;
  const rows=cmr&&selected?m.rows.filter(r=>r.o.id===selected):m.rows;
  $('#ll').setAttribute('aria-pressed',!cmr);
  $('#cmr').setAttribute('aria-pressed',cmr);
  $('#orders').hidden=$('#charge').hidden=!cmr;
  $('#size').textContent='@page{size:A4 '+(cmr?'portrait':'landscape')+';margin:0}';
  document.title=cmr?'CMR-'+(selected?rows[0].cmr:m.t.code):m.ll;
  $('#info').textContent=(cmr?'DİKEY A4':'YATAY A4')+' • '+rows.length+' GÖNDERİ • ÖRNEK BELGE • GERÇEK SEVKTE KULLANILMAZ';
  const required=['sender','receiver','goods','pallets','length','width','height',...(cmr?['senderAddress','receiverAddress','packing','loading','unloading','issue','issueDate','pickup']:['stop'])];
  const gaps=rows.map(r=>{
    const missing=required.filter(k=>!r.p[k]).map(k=>fields[k]);
    return missing.length?r.o.code+' • '+missing.join(', '):'';
  }).filter(Boolean);
  if(cmr&&!m.carrierAddress)gaps.unshift('TAŞIYICI ADRESİ');
  $('#missing').textContent=gaps.length?'EKSİK BİLGİLER\n'+gaps.join('\n'):'';
  $('main').innerHTML=cmr?rows.map(r=>cmrPage({...m,t:{...m.t,showFreight:$('#charge input').checked}},r)).join(''):ladelist(m);

  const display=v=>v==null?'—':v.toLocaleString('tr-TR',{maximumFractionDigits:2});
  $('#cards').innerHTML=rows.map(r=>`<div><b>CMR ${esc(r.cmr)} · ${esc(r.o.code)}</b>
    <p>${esc(r.o.origin)} → ${esc(r.o.destination)}</p>
    <small>GÖNDERİCİ / ALICI</small>${esc(r.p.sender||'—')} → ${esc(r.p.receiver||'—')}
    <p>${esc(r.p.goods||'—')} · ${display(r.pallets)} PALET</p>
    ${display(r.kg)} KG · ${display(r.volume)} M³ · ${display(r.ldm)} LDM</div>`).join('');
  fit();
}
function input(name,label,value='',type='text',attrs=''){
  return `<label>${label}<input type="${type}" name="${name}" value="${esc(value??'')}" ${attrs} maxlength="140"></label>`;
}
function edit(){
  $('#warning').textContent='';
  $('#editor').innerHTML='<div class="grid">'+input('title','FİRMA BAŞLIĞI',m.company,'text','required')+
    input('address','FİRMA ADRESİ',data.letterhead?.address)+
    (m.vehicle?.carrierId?input('carrierAddress','DIŞ TAŞIYICI ADRESİ • BU SEFER',m.carrierAddress):'')+
    '</div><p>PALET ÖLÇÜLERİ HER GÖNDERİ İÇİN TEK TİP KABUL EDİLİR. BOŞALTMA SIRASINI 1 İLE GÖNDERİ SAYISI ARASINDA GİRİN.</p>'+
    m.rows.map(({p,o,customer},i)=>`<details open><summary>${esc(o.code)} · ${esc(customer)} · ${esc(o.origin)} → ${esc(o.destination)}</summary><div class="grid">
    ${Object.entries(fields).map(([k,label])=>input(i+'-'+k,label,p[k],numeric.includes(k)?'number':dates.includes(k)?'date':'text',numeric.includes(k)?'min="1" step="1" max="'+(k==='stop'?m.rows.length:9999)+'"':'')).join('')}</div></details>`).join('');
  $('dialog').showModal();
}
$('form').onsubmit=event=>{
  event.preventDefault();
  try{
    if(localStorage.getItem(key)!==raw)throw Error('KAYIT DEĞİŞTİ. PENCEREYİ KAPATIP YENİLEYİN.');
    const next=updatePapers(data,id,new FormData(event.target));
    localStorage.setItem(key,JSON.stringify(next));
    $('dialog').close();load();
  }catch(e){$('#warning').textContent=e.name==='Error'?e.message:'KAYDEDİLEMEDİ. TARAYICI ALANINI KONTROL EDİN.';}
};
$('#edit').onclick=edit;
$('#cancel').onclick=()=>$('dialog').close();
$('#print').onclick=()=>window.print();
$('#ll').onclick=()=>{cmr=false;render();};
$('#cmr').onclick=()=>{cmr=true;render();};
$('#orders').onchange=$('#charge input').onchange=render;
window.addEventListener('resize',fit);
function refresh(){
  try{load();}catch{
    $('#tools').hidden=true;
    $('main').innerHTML='';$('#cards').innerHTML='';
    $('#error').textContent='SEFER AÇILAMADI. İLGİLİ FİRMANIN SEFER DETAYINDAN TEKRAR DENEYİN.';
  }
}
window.addEventListener('storage',e=>{if(e.key===key&&!$('dialog').open)refresh();});
$('dialog').addEventListener('close',()=>{if(localStorage.getItem(key)!==raw)refresh();});
refresh();
new ResizeObserver(fit).observe(document.querySelector('aside'));
