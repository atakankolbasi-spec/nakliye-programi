// Kart ve sefer ekleme pencerelerinin canlı önizlemeli görünümü. Yalnızca formdaki değerleri okur; kayda dokunmaz.
const TR='tr-TR';
export const buyuk=s=>String(s??'').toLocaleUpperCase(TR).trim();
export const bugun=()=>new Date().toLocaleDateString('sv');
export function ayEkle(iso,ay){
  const [y,m,d]=iso.split('-').map(Number);
  const hedef=new Date(Date.UTC(y,m-1+ay,1));
  const son=new Date(Date.UTC(hedef.getUTCFullYear(),hedef.getUTCMonth()+1,0)).getUTCDate();
  hedef.setUTCDate(Math.min(d,son));
  return hedef.toISOString().slice(0,10);
}
export function kalanGun(iso,gun){
  if(!/^\d{4}-\d\d-\d\d$/.test(iso||''))return null;
  return Math.round((Date.parse(iso)-Date.parse(gun))/864e5);
}
export const gunEkle=(iso,gun)=>new Date(Date.parse(iso)+gun*864e5).toISOString().slice(0,10);
export const tarihYaz=iso=>/^\d{4}-\d\d-\d\d$/.test(iso||'')?iso.split('-').reverse().join('.'):'—';
export function sureYaz(iso,gun){
  const g=kalanGun(iso,gun);if(g===null)return '—';
  return `${tarihYaz(iso)} · ${g<0?`${-g} GÜN GEÇTİ`:g===0?'BUGÜN':`${g} GÜN`}`;
}
export const basHarf=ad=>buyuk(ad).split(/\s+/).filter(Boolean).slice(0,2).map(k=>k[0]).join('');
export const doluluk=degerler=>[degerler.filter(v=>String(v??'').trim()!=='').length,degerler.length];

const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const secim=(form,ad)=>{const c=form.elements[ad];return c?.tagName==='SELECT'?buyuk(c.selectedOptions[0]?.textContent):'';};
const deger=(form,ad)=>buyuk(form.elements[ad]?.value);

function govde(dialog){
  const sar=el('div','ka'),on=el('aside','ka-on'),sag=el('div','ka-sag');
  on.setAttribute('aria-hidden','true');sag.append(...dialog.childNodes);sar.append(on,sag);dialog.append(sar);
  return on;
}
function cipKutusu(){const k=el('span','ka-cipler');k.setAttribute('role','group');return k;}
function cip(metin,tikla){const b=el('button','ka-cip',metin);b.type='button';b.addEventListener('click',tikla);return b;}
function secimCipleri(form){
  for(const s of form.querySelectorAll('select')){
    if(s.name==='driverId'||s.disabled||s.options.length<2||s.options.length>6)continue;
    const kutu=cipKutusu();
    for(const o of s.options){const b=cip(o.textContent,()=>{s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));});b.dataset.deger=o.value;kutu.append(b);}
    const esle=()=>{for(const b of kutu.children)b.setAttribute('aria-pressed',String(b.dataset.deger===s.value));};
    s.addEventListener('change',esle);esle();s.classList.add('ka-gizli');s.tabIndex=-1;s.after(kutu);
  }
}
function kisayol(input,liste){
  if(!input||input.disabled)return;
  const kutu=cipKutusu();kutu.classList.add('ka-kisa');
  const esle=()=>{for(const b of kutu.children)b.setAttribute('aria-pressed',String(b.dataset.deger===input.value));};
  for(const [metin,v] of liste){const b=cip(metin,()=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));});b.dataset.deger=String(v);kutu.append(b);}
  input.addEventListener('input',esle);esle();input.after(kutu);
}
const tarihKisayol=(input,g)=>kisayol(input,[['+6 AY',ayEkle(g,6)],['+1 YIL',ayEkle(g,12)],['+2 YIL',ayEkle(g,24)]]);

function satirlar(on,liste){const dl=el('div','ka-ozet');for(const [k,v] of liste){const r=el('div');r.append(el('span','',k),el('b','',v||'—'));dl.append(r);}on.append(dl);}
function rozetler(on,liste){const k=el('div','ka-rozetler');for(const r of liste.filter(Boolean))k.append(el('span','ka-rozet',r));on.append(k);}
function plaka(metin,kucuk){const p=el('div','ka-plaka'+(kucuk?' kucuk':''));p.append(el('b','','TR'),el('span','',metin));return p;}
function cubuk(on,form){
  const adlar=[...new Set([...form.elements].filter(c=>c.name&&c.type!=='hidden'&&c.type!=='submit').map(c=>c.name))];
  const [dolu,toplam]=doluluk(adlar.map(a=>form.elements[a].value));
  const k=el('div','ka-dolu'),ust=el('div');ust.append(el('span','','KART DOLULUĞU'),el('b','',`${dolu} / ${toplam}`));
  const c=el('div','ka-cubuk'),i=el('i');i.style.width=`${toplam?Math.round(dolu/toplam*100):0}%`;c.append(i);k.append(ust,c);on.append(k);
}
function kartOnizle(on,form,type){
  const g=bugun(),d=a=>deger(form,a),s=a=>secim(form,a);
  on.replaceChildren(el('div','ka-ust','CANLI ÖNİZLEME'));
  const resim=el('div','ka-resim ka-'+type);on.append(resim);
  if(type==='vehicles'){
    const p=el('div','ka-plakalar');p.append(plaka(d('plate')||'PLAKA'));if(d('trailer'))p.append(plaka(d('trailer'),true));on.append(p);
    rozetler(on,[s('carrierId')||'ÖZMAL',d('capacity')&&`${d('capacity')} TON`]);
    satirlar(on,[['ŞUBE',s('branch')],['SÜRÜCÜSÜ',form.elements.driverId?.value?s('driverId').split(' · ')[0]:''],['MUAYENE',sureYaz(form.elements.inspection?.value,g)],['SİGORTA',sureYaz(form.elements.insurance?.value,g)]]);
  }else{
    resim.append(el('span','ka-harf',basHarf(d('name'))||'+'));
    on.append(el('div','ka-ad'+(d('name')?'':' bos'),d('name')||(type==='drivers'?'SÜRÜCÜ ADI':type==='branches'?'ŞUBE ADI':'FİRMA ADI')));
    if(type==='drivers'){rozetler(on,[s('carrierId')||'ÖZMAL',s('licence')&&`EHLİYET ${s('licence')}`]);
      satirlar(on,[['ŞUBE',s('branch')],['EHLİYET',sureYaz(form.elements.expiry?.value,g)],['SAĞLIK RAPORU',sureYaz(form.elements.healthExpiry?.value,g)]]);}
    if(type==='customers'){const adres=String(form.elements.addresses?.value??'').split('\n').map(buyuk).filter(Boolean);
      rozetler(on,[s('kind')]);satirlar(on,[['ŞEHİR',d('city')],['KAYITLI ADRES',adres.length?`${adres.length} ADRES`:''],['İLK ADRES',adres[0]]]);}
    if(type==='carriers'){rozetler(on,[d('terms')&&`VADE ${d('terms')}`]);satirlar(on,[['ŞEHİR',d('city')],['BANKA',d('bank')],['HESAP',d('iban')]]);}
    if(type==='branches')satirlar(on,[['ŞEHİR',d('city')]]);
  }
  cubuk(on,form);
}
export function kartSusle(dialog){
  const form=dialog.querySelector('#card-form');if(!form)return;
  const type=form.dataset.cardType,g=bugun(),on=govde(dialog);
  secimCipleri(form);
  kisayol(form.elements.capacity,[['12 TON','12'],['24 TON','24'],['26 TON','26']]);
  for(const ad of ['inspection','insurance','expiry','healthExpiry'])tarihKisayol(form.elements[ad],g);
  const ana=form.querySelector('.dialog-footer [type=submit]');
  if(ana&&!form.dataset.recordId){const b=el('button','secondary ka-tekrar','KAYDET VE YENİ EKLE');b.type='button';ana.before(b);
    b.addEventListener('click',()=>{form.dataset.again='1';form.requestSubmit();});}
  ana?.addEventListener('click',()=>{form.dataset.again='';});
  const ciz=()=>kartOnizle(on,form,type);
  form.addEventListener('input',ciz);form.addEventListener('change',ciz);ciz();setTimeout(()=>on.classList.add('ka-cizildi'),700);
  form.querySelector('input:not([type="hidden"]),textarea')?.focus();
}
export function seferSusle(dialog){
  const form=dialog.querySelector('#quick-form');if(!form)return;
  const on=govde(dialog),g=bugun();
  kisayol(form.elements.date,[['BUGÜN',g],['YARIN',gunEkle(g,1)]]);
  const ciz=()=>{
    const arac=form.elements.vehicleId.value?secim(form,'vehicleId').split(' · '):[];
    const surucu=form.elements.driverId.value?secim(form,'driverId').split(' · ')[0]:'';
    on.replaceChildren(el('div','ka-ust','SEFER ÖZETİ'),el('div','ka-resim ka-vehicles'));
    const p=el('div','ka-plakalar');p.append(plaka(arac[0]||'PLAKA'));on.append(p);
    rozetler(on,[arac[1],`${form.querySelectorAll('.qs-load').length} YÜK`]);
    on.append(el('div','ka-yol',form.querySelector('#qs-route')?.textContent||''));
    satirlar(on,[['SÜRÜCÜ',surucu],['ÇIKIŞ',tarihYaz(form.elements.date.value)],['SONUÇ',form.querySelector('#qs-profit')?.textContent]]);
  };
  const sonra=()=>setTimeout(ciz);
  form.addEventListener('input',sonra);form.addEventListener('change',sonra);form.addEventListener('click',sonra);ciz();setTimeout(()=>on.classList.add('ka-cizildi'),700);
  form.querySelector('select,input:not([type="hidden"])')?.focus();
}
