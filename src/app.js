import {registerExisting} from './mrn-watch.js';
import {kartSusle,seferSusle,kalanGun,basHarf} from './kart.js';
registerExisting();
import {installPlanCheck} from './plan-check.js';
import {linkOrder} from './quotes.js';
import {agendaShell,bindAgenda} from './agenda.js';
import {loadingHub,bindHub} from './loading-hub.js';
import {companyKey,driverURL,sendMessage,conversation,assignment} from './dispatch.js';
import { seed } from './data.js';
import { icon } from './icons.js';
import {hizliSefer,sonIs,hizliKar} from './hizli.js';
import {menu,izinli} from './menu.js';
import {yakitYerleri,yakitElle,yakitTutar,yakitNot} from './yakit.js';
import { upper, money, csv, branchNames, CURRENCIES, STATUSES, totals, scopeTrips, availableVehicles, availableDrivers, tripRevenue, validateOrder, validateTrip, setStatus, setDelivery, deliveryStatus, sampleRates, reportRateSets, isoToday } from './domain.js';
import { upsertCard, archiveCard, addExpense, decideExpense, recordPayment, totalTripCost, carrierBalance, EXPENSE_TYPES } from './records.js';

const COMPANIES = {'demo-a':'ÖRNEK FİRMA A','demo-b':'ÖRNEK FİRMA B'};
let companyId='demo-a';
try {const selected=localStorage.getItem('nakliye.preview.company');if(Object.hasOwn(COMPANIES,selected))companyId=selected;}catch{}
const storageKey = () => companyKey(companyId);
let snapshot;
const e = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let storageWarning = '';
function load() {
  try {
    const saved = localStorage.getItem(storageKey()); snapshot=saved; if (!saved) return seed(companyId);
    const parsed = JSON.parse(saved);
    if (parsed.version !== 1 || !['customers','carriers','vehicles','drivers','orders','trips','activity'].every(k=>Array.isArray(parsed[k]))) throw Error();
    if(parsed.companyId&&parsed.companyId!==companyId)throw Error('FİRMA UYUŞMAZLIĞI');
    parsed.companyId=companyId;parsed.branches??=seed(companyId).branches;parsed.expenses??=[];parsed.payments??=[];
    return parsed;
  } catch { storageWarning = 'KAYITLAR OKUNAMADI. ÖRNEK VERİLER AÇILDI; ESKİ KAYITLARIN ÜZERİNE YAZILMADI.'; return seed(companyId); }
}
let data = load();
let view = { page:'overview', branch:'ALL', period:isoToday().slice(0,7), currency:'TRY', filter:'ALL', search:'', selected:'t1', zoom:1, rateMode:'transaction', rateDate:reportRateSets.at(-1).date, archived:false };
const app = document.querySelector('#app');
const dialog = document.querySelector('#editor');
let dialogReturnFocus = null;
function visible(element) { return Boolean(element?.getClientRects().length); }
function focusPoint(element = document.activeElement) {
  if (!element || !app.contains(element)) return null;
  let selector = null;
  if (element.id) selector = `#${CSS.escape(element.id)}`;
  else {
    const keys = ['data-row','data-due','data-settle','data-pane','data-edit-card','data-archive-card','data-restore-card','data-new-card','data-edit-order','data-detail-trip','data-select-trip','data-currency','data-trip-filter','data-action','data-zoom','href'];
    const key = keys.find(key => element.hasAttribute(key));
    if (key) {
      selector = `${element.tagName.toLowerCase()}[${key}="${CSS.escape(element.getAttribute(key))}"]`;
      if (element.hasAttribute('data-card-type')) selector += `[data-card-type="${CSS.escape(element.dataset.cardType)}"]`;
      if (['data-action','href'].includes(key) && element.hasAttribute('aria-label')) selector += `[aria-label="${CSS.escape(element.getAttribute('aria-label'))}"]`;
    }
  }
  if (!selector) return null;
  const matches = [...app.querySelectorAll(selector)].filter(visible);
  const point = { selector, index: Math.max(0, matches.indexOf(element)) };
  if (element.matches('input[type="search"], input[type="text"], textarea')) {
    point.start = element.selectionStart; point.end = element.selectionEnd;
  }
  return point;
}
function focusHeading() { const heading = app.querySelector('h1'); if (heading) { heading.tabIndex = -1; heading.focus(); } }
function restoreFocus(point, fallback = false) {
  const matches = point ? [...app.querySelectorAll(point.selector)].filter(visible) : [];
  const target = matches[point?.index] ?? matches[0] ?? (fallback ? app.querySelector('[data-action="toggle-archive"]') : null);
  if (target) {
    target.focus();
    if (typeof point?.start === 'number' && target.setSelectionRange) target.setSelectionRange(point.start, point.end);
  } else if (fallback) focusHeading();
}
dialog.addEventListener('close', () => { if (!dialog.open) restoreFocus(dialogReturnFocus, true); });
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || !dialog.open) return;
  const controls = [...dialog.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')].filter(visible);
  const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
});
const names = {overview:'GENEL BAKIŞ',orders:'SİPARİŞLER',trips:'SEFERLER',loading:'3B YÜKLEME',agenda:'İŞ TAKİBİ',fleet:'FİLO',drivers:'SÜRÜCÜLER',carriers:'TAŞIYICILAR',customers:'MÜŞTERİLER',finance:'FİNANS VE FATURALAR',branches:'ŞUBELER',reports:'RAPORLAR',settings:'AYARLAR'};
const find = (key,id) => data[key].find(x=>x.id===id);
const carrierName = id => find('carriers',id)?.name ?? 'ÖZMAL';
const vehicle = trip => find('vehicles',trip.vehicleId);
const isPartial = trip => trip.orderIds.length>1 || trip.orderIds.some(id=>find('orders',id)?.type==='PARSİYEL');
const rates = () => view.rateMode==='report'?reportRateSets.find(r=>r.date===view.rateDate).rates:null;
const options = (items,selected) => items.map(([value,label])=>`<option value="${e(value)}"${String(value)===String(selected)?' selected':''}>${e(label)}</option>`).join('');
const branches = selected => options(branchNames(data,true).map(b=>[b,b]),selected);
const currencies = selected => options(CURRENCIES.map(c=>[c,c==='TRY'?'TL':c]),selected);
const badge = status => `<span class="status ${status==='YOLDA'||status==='MÜSAİT'?'green':status==='YÜKLENİYOR'?'gold':status==='TESLİM EDİLDİ'?'muted':'blue'}"><i></i>${e(status)}</span>`;
const dateLabel = value => new Intl.DateTimeFormat('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(value+'T12:00:00'));
const empty = (title='GÖSTERİLECEK KAYIT YOK',text='FİLTRELERİ DEĞİŞTİREBİLİRSİNİZ.') => `<div class="empty">${icon('box')}<h3>${title}</h3><p>${text}</p></div>`;
const currentTrips = () => scopeTrips(data,view.branch,view.period).filter(t=>(view.filter==='ALL'||(view.filter==='INTL'?t.international:!t.international)) && upper(`${t.code} ${t.origin} ${t.destination} ${vehicle(t)?.plate}`).includes(upper(view.search)));
const currentOrders = () => data.orders.filter(o=>(view.branch==='ALL'||o.branch===view.branch)&&(view.period==='ALL'||o.date.startsWith(view.period)) && upper(`${o.code} ${o.origin} ${o.destination} ${find('customers',o.customerId)?.name}`).includes(upper(view.search)));
function toast(text) { const el=document.querySelector('#toast');el.textContent=upper(text);el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),4500); }
function save(next, message) {
  try { if(storageWarning) throw new Error('KAYITLAR OKUNAMADIĞI İÇİN ÜZERİNE YAZILMADI.'); if(localStorage.getItem(storageKey())!==snapshot)throw Error('KAYIT DEĞİŞTİ. PENCEREYİ KAPATIP TEKRAR DENEYİN.');
    const updated=JSON.stringify(next);
    localStorage.setItem(storageKey(),updated);snapshot=updated;data=next;dialog.close();render();toast(message);return true; }
  catch(err) { const el=dialog.querySelector('.form-error');if(el)el.textContent=upper(err.message||'KAYDEDİLEMEDİ.');else toast('KAYIT YAPILAMADI. TARAYICI DEPOLAMASINI KONTROL EDİN.');return false; }
}
function metric(label,value,extra='') { return `<div class="metric"><span class="eyebrow">${label}</span><strong>${value}</strong>${extra}</div>`; }
function filters() {
  if(['loading','agenda'].includes(view.page))return '';
  const month=isoToday().slice(0,7);const d=new Date(isoToday()+'T12:00:00');d.setMonth(d.getMonth()-1);const prev=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  return `<div class="filters"><label class="sr-only" for="period">DÖNEM</label><select id="period" data-filter="period">${options([[month,'BU AY'],[prev,'GEÇEN AY'],['ALL','TÜM DÖNEMLER']],view.period)}</select><div class="currency" role="group" aria-label="PARA BİRİMİ">${CURRENCIES.map(c=>`<button data-currency="${c}" aria-pressed="${view.currency===c}" class="${view.currency===c?'active':''}">${c==='TRY'?'TL':c}</button>`).join('')}</div><button class="primary" data-action="new-trip">${icon('plus')} YENİ SEFER</button></div>`;
}
function tabs() {return `<div class="tabs" role="group" aria-label="SEFER TÜRÜ">${[['ALL','TÜMÜ'],['LOCAL','YURT İÇİ'],['INTL','ULUSLARARASI']].map(([id,label])=>`<button data-trip-filter="${id}" aria-pressed="${view.filter===id}" class="${view.filter===id?'active':''}">${label}</button>`).join('')}</div>`;}
const symbols = ['overview','orders','trips','fleet','drivers','carriers','customers','finance','branches','reports','settings','pin','cargo','calendar','check','bell'];
function emblem(key) {
  const n = symbols.indexOf(key==='loading'?'cargo':key==='agenda'?'calendar':key);
  return '<span aria-hidden="true" class="emblem" style="background-position:'+ (n%4*100/3)+'% '+(Math.floor(n/4)*100/3)+'%"></span>';
}
const captions = {
  agenda:'VADELER, GİDERLER VE SİPARİŞ DOSYALARI',
  loading:'DORSE SEÇİMİ VE PALET YERLEŞİMİ',
  orders:'YÜKLER VE SEFER PLANLAMASI', trips:'GÜZERGÂHLAR VE TESLİMATLAR',
  fleet:'ÇEKİCİLER VE DORSELER', drivers:'MÜSAİTLİK VE BELGE TARİHLERİ',
  carriers:'DIŞ FİLO VE ÖDEME HESAPLARI', customers:'GÖNDERİCİLER VE ALICILAR',
  finance:'ALACAKLAR VE ÖDEMELER', branches:'GELİR, GİDER VE ŞUBE KÂRI',
  reports:'MALİYET VE KÂRLILIK', settings:'FİRMA VE İŞLEM GEÇMİŞİ'
};
function render() {
  const returnFocus = focusPoint();
  const page = view.page;
  const changed = app.dataset.page !== page;
  app.dataset.page = page;
  app.innerHTML = `<aside class="rail ${changed?"changed":""}" aria-label="ANA MENÜ"><a class="brandmark" href="#overview" aria-label="ANA SAYFA"><span class="amblem"><img src="./assets/amblem.png" alt="" width="240" height="219"><i></i></span><b>TRUCK <em>OPERATION</em></b></a><nav aria-label="ANA BÖLÜMLER">${menu(globalThis.ntYetki).map(([grup,ids])=>[grup,ids.filter(id=>id!=='settings')]).filter(([,ids])=>ids.length).map(([grup,ids])=>`<div class="rail-group" role="group" aria-label="${grup}"><small>${grup}</small>${ids.map(id=>`<a href="#${id}" class="rail-item ${page===id?'active':''}" aria-label="${names[id]}" title="${names[id]}"${page===id?' aria-current="page"':''}>${emblem(id)}<span class="rail-tip">${id==="finance"?"FİNANS":names[id]}</span></a>`).join('')}</div>`).join('')}</nav><div class="rail-bottom">${izinli('settings',globalThis.ntYetki)?`<a class="rail-item ${page==='settings'?'active':''}" href="#settings" aria-label="AYARLAR" title="AYARLAR">${emblem("settings")}<span class="rail-tip">AYARLAR</span></a>`:''}<span class="profile" aria-label="ÖRNEK KULLANICI">MK</span></div></aside>
  <div class="workspace"><header class="topbar"><button type="button" class="wordmark" data-action="company" aria-label="ÖRNEK FİRMA SEÇ">TRUCK <em>OPERATION</em><span>${COMPANIES[companyId]} ${icon('chevron')}</span></button><button class="mobile-menu-button secondary" data-action="navigation" aria-label="ANA MENÜYÜ AÇ" aria-haspopup="dialog">MENÜ</button><nav class="top-nav" aria-label="HIZLI ERİŞİM">${['overview','trips','finance','reports'].filter(id=>izinli(id,globalThis.ntYetki)).map(id=>`<a href="#${id}" class="${page===id?'active':''}">${id==='finance'?'FİNANS':names[id]}</a>`).join('')}</nav><div class="top-tools"><label class="sr-only" for="branch">ŞUBE</label><select id="branch" data-filter="branch">${options([['ALL','TÜM ŞUBELER'],...branchNames(data).map(b=>[b,b])],view.branch)}</select><button class="icon-button notification" data-action="attention" aria-label="ÖNCELİKLİ İŞLER">${emblem("bell")}<i></i></button><span class="profile top-profile">${String(globalThis.ntAd||"MK").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toLocaleUpperCase("tr").replace(/[^\p{L}\p{N}]/gu,"")||"MK"}</span></div></header>
  <section class="demo-notice" aria-label="DENEME SÜRÜMÜ"><strong>DENEME SÜRÜMÜ</strong><span>YALNIZCA ÖRNEK VERİ KULLANIN. KAYITLAR BU TARAYICIDA TUTULUR. GERÇEK FİRMA GİRİŞİ, E-FATURA VE CANLI GPS YOKTUR.</span></section>
  <main id="main" class="${changed?"enter":""}"><div class="page-heading"><div>${page==="overview"?"":emblem(page)}<span class="eyebrow section-kicker">${page==='overview'?'TEK MERKEZ. TAM KONTROL.':'ÇALIŞMA ALANI / '+names[page]}</span><h1 tabindex="-1">${page==='overview'?'OPERASYON MERKEZİ':names[page]}</h1><p>${page==='overview'?'YURT İÇİ VE ULUSLARARASI TAŞIMALAR':captions[page]}</p></div>${filters()}</div>
  ${storageWarning?`<p class="warning" role="alert">${storageWarning}</p>`:''}
  <div id="page-content">${page==='overview'?overview():page==='orders'?ordersPage():page==='trips'?tripsPage():page==='agenda'?agendaShell():page==='loading'?loadingHub(data,scopeTrips(data,view.branch,'ALL'),e):page==='finance'?financePage():page==='reports'?reportsPage():page==='settings'?settingsPage():directoryPage(page)}</div>
  <footer class="page-footer"><span><i></i> ÖRNEK ÇALIŞMA ALANI <b>·</b> KAYITLAR BU TARAYICIDA TUTULUR</span><span>CANLI GPS VE RESMÎ FATURA BAĞLANTISI YOK <b>·</b> V0.1</span></footer></main></div>`;
  if(page==='agenda')bindAgenda({data,view,e,options,save,toast,paymentDialog,cardDialog,companyId,orderFromQuote});
  if(page==='loading')bindHub(companyId,scopeTrips(data,view.branch,'ALL'));
  document.title = `${names[page]} | NAKLİYE`;
  if (changed) app.querySelector(".rail-item.active")?.scrollIntoView({block:"nearest"});
  restoreFocus(returnFocus, Boolean(returnFocus));
}
function mapURL(t,branch='ALL'){
 return './harita.html?'+e(new URLSearchParams({firma:companyId,sefer:t.id,sube:branch}).toString());
}
function overview() {
  const t=totals(data,{branch:view.branch,currency:view.currency,period:view.period});
  const trips=currentTrips(); const active=trips.filter(t=>t.status!=='TESLİM EDİLDİ');
  const free=availableVehicles(data).filter(v=>view.branch==='ALL'||v.branch===view.branch);
  return `<div class="panorama"><section class="hero" aria-label="FİRMA ÖZETİ"><div class="hero-scene" role="img" aria-label="GÜN BATIMINDA DAĞ YOLUNDA SİYAH TIR"></div><div class="hero-finance">${metric('TOPLAM GELİR',money(t.revenue,view.currency))}${metric('TOPLAM GİDER',money(t.cost,view.currency))}${metric('NET KÂR',money(t.profit,view.currency))}</div><div class="hero-caption"><span class="fine-dot"></span> İŞLEM TARİHİNDEKİ KUR <span class="hero-divider">/</span> ÖRNEK TUTARLAR</div></section>
  <section class="operations" aria-label="SEFER TAKİBİ"><div class="map-panel"><div class="panel-heading map-heading"><div><span class="eyebrow">GÜZERGÂH GÖRÜNÜMÜ</span><h2>SEFER HARİTASI</h2></div><span class="map-demo"><i></i> TEMSİLİ KONUM</span></div>${map(trips)}${trips.length?`<a class="map-open" href="${mapURL(trips.find(t=>t.id===view.selected)??active[0]??trips[0],view.branch)}">ADRES DETAYI</a>`:""}<div class="map-zoom"><button data-zoom="1" aria-label="HARİTAYI YAKINLAŞTIR">+</button><button data-zoom="-1" aria-label="HARİTAYI UZAKLAŞTIR">−</button></div><div class="map-attribution">NATURAL EARTH · SEFER GÜZERGÂHLARI</div></div><div class="map-stats"><span>${emblem("pin")}<b>${active.length}</b> AKTİF SEFER</span><span>${emblem("cargo")}<b>${active.filter(isPartial).length}</b> PARSİYEL</span><span>${emblem("fleet")}<b>${free.length}</b> MÜSAİT ARAÇ</span></div></section></div><section class="lower"><div class="trip-panel"><div class="panel-heading"><div><span class="eyebrow">OPERASYON TAKİBİ</span><h2>SEFER AKIŞI <span class="count">${trips.length}</span></h2></div><a href="#trips" class="text-link">TÜMÜ ${icon('arrow')}</a></div>${tabs()}<div class="trip-stream">${trips.slice(0,4).map(t=>tripRow(t)).join('')||empty('BU SEÇİMDE SEFER YOK')}</div><button class="plan-link" data-action="plan-trip">${icon('plus')} YENİ SEFER PLANLA ${icon('arrow')}</button></div>
  <div class="bottom-overview"><div class="branch-summary"><div class="section-head"><h2>ŞUBE PERFORMANSI</h2><span class="eyebrow">NET KÂR · ${view.currency==='TRY'?'TL':view.currency}</span></div>${branchBars()}</div><div class="attention-summary"><h2>ÖNCELİKLİ İŞLER</h2>${attentionRows()}</div><div class="receivable-summary"><span class="eyebrow">BEKLEYEN TAHSİLAT</span><strong>${money(t.receivable,view.currency)}</strong><a href="#finance" class="text-link">TAHSİLAT TAKVİMİNİ AÇ ${icon('arrow')}</a></div></div></section>`;
}
function tripRow(t) {
  const v=vehicle(t);const selected=view.selected===t.id;
  return `<button class="trip-row ${selected?'selected':''}" data-select-trip="${e(t.id)}" aria-label="${e(t.code+' '+t.origin+' '+t.destination)}"><span class="trip-symbol">${emblem("trips")}</span><span class="trip-main"><b>${e(t.code)}</b><strong>${e(t.origin)} <span class="route-arrow">→</span> ${e(t.destination)}</strong><small>${e(v?.plate)} <span>·</span> ${v?.carrierId?'TAŞIYICI':'ÖZMAL'}</small></span><span class="trip-branch">${e(t.owner)}${t.owner===t.executor?"":" → "+e(t.executor)}</span><span class="trip-right">${badge(t.status)}<small>${isPartial(t)?`PARSİYEL · ${t.orderIds.length} YÜK`:'KOMPLE'}</small></span></button>`;
}
import {coords} from './cities.js';
function xy(city) {const p=coords[upper(city)];if(!p)return null;const rad=Math.PI/180;return [500+1060*(p[0]-19.5)*rad,250+1060*(Math.log(Math.tan((90+45.5)*rad/2))-Math.log(Math.tan((90+p[1])*rad/2)))];}
function map(trips) {
  const mapped=trips.filter(t=>t.status!=='TESLİM EDİLDİ'&&xy(t.origin)&&xy(t.destination));
  const cities=[...new Set(mapped.flatMap(t=>[t.origin,t.destination]))];
  const selected=mapped.find(t=>t.id===view.selected)??mapped[0];
  return `<svg class="route-map" viewBox="0 0 1000 540" role="img" aria-label="AVRUPA VE TÜRKİYE SEFER GÜZERGÂHLARI. KONUMLAR TEMSİLİDİR."><defs><filter id="route-glow"><feGaussianBlur stdDeviation="2"/></filter><radialGradient id="map-vignette"><stop offset=".5" stop-color="#0c1114" stop-opacity="0"/><stop offset="1" stop-color="#0c1114" stop-opacity=".16"/></radialGradient></defs><g transform="translate(${500*(1-view.zoom)} ${270*(1-view.zoom)}) scale(${view.zoom})"><image href="./assets/europe.svg" width="1000" height="540"/>${mapped.map(t=>{const [x1,y1]=xy(t.origin),[x2,y2]=xy(t.destination);const active=t.id===selected?.id;const cx=(x1+x2)/2,cy=(y1+y2)/2-Math.min(138,Math.abs(x1-x2)*.48);
    const progress=Math.abs(x1-x2) > 430 ? .68 : .44;
    const truckY=(1-progress)**2*y1+2*progress*(1-progress)*cy+progress**2*y2;
    return `<g class="map-route ${active?'chosen':''}"><path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}"/><path class="beam" pathLength="100" d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}"/><circle cx="${(x1+2*cx+x2)/4}" cy="${(y1+2*cy+y2)/4}" r="4"/>${Math.abs(x2-x1)>150?`<svg x="${x1+(x2-x1)*progress-31}" y="${truckY-31}" width="62" height="62" viewBox="640 0 320 320"><image href="./assets/symbols.png" width="1280" height="1280"/></svg>`:""}</g>`;}).join('')}${cities.map(city=>{const [x,y]=xy(city);const [dx,dy]=({"ROTTERDAM":[-8,-16],"BURSA":[-104,8],"İZMİR":[-85,24],"ANKARA":[14,22],"İSTANBUL":[14,-10]})[city]??[12,-13];return `<g class="map-city"><circle cx="${x}" cy="${y}" r="8" class="city-halo"/><circle cx="${x}" cy="${y}" r="4.4"/><text x="${x+dx}" y="${y+dy}">${e(city)}</text></g>`;}).join('')}</g><rect width="1000" height="540" fill="url(#map-vignette)" pointer-events="none"/></svg>${selected?`<button class="map-callout" data-detail-trip="${e(selected.id)}"><span class="eyebrow">SEÇİLİ SEFER ${icon('arrow')}</span><b>${e(selected.code)}</b><span>${e(selected.origin)} → ${e(selected.destination)}</span><small>${badge(selected.status)} <span>· ${e(vehicle(selected)?.plate)}</span></small></button>`:`<div class="map-empty">BU SEÇİMDE HARİTALANAN AKTİF SEFER YOK</div>`}`;
}
function branchBars() {const bs=(view.branch==='ALL'?branchNames(data):[view.branch]).map(b=>({name:b,profit:totals(data,{branch:b,currency:view.currency,period:view.period}).profit})).sort((a,b)=>b.profit-a.profit);const max=Math.max(...bs.map(b=>Math.abs(b.profit)),1);return bs.map(b=>`<a class="branch-bar" href="#reports" data-branch-link="${e(b.name)}"><span>${e(b.name)}</span><i><em style="width:${Math.max(2,Math.abs(b.profit)/max*100)}%;${b.profit<0?'background:var(--danger)':''}"></em></i><b>${money(b.profit,view.currency)}</b></a>`).join('');}
function attentionItems() {
  const today=isoToday();const soon=new Date(today+'T12:00:00');soon.setDate(soon.getDate()+30);const until=soon.toISOString().slice(0,10);
  const overdue=currentOrders().filter(o=>o.due<today&&o.paid<o.amount).length;
  const docs=[...data.vehicles.filter(v=>!v.archived&&(view.branch==='ALL'||v.branch===view.branch)).flatMap(v=>[v.inspection,v.insurance]),...data.drivers.filter(v=>!v.archived&&(view.branch==='ALL'||v.branch===view.branch)).flatMap(v=>[v.expiry,v.healthExpiry])].filter(d=>d&&d<=until).length;
  const done=scopeTrips(data,view.branch,view.period).filter(t=>t.status==='TESLİM EDİLDİ').length;
  return [{icon:'doc',n:overdue,label:'VADESİ GEÇEN ALACAK',page:'finance'},{icon:'calendar',n:docs,label:'YAKLAŞAN / GEÇEN BELGE',page:'agenda'},{icon:'check',n:done,label:'TESLİM EDİLEN SEFER',page:'trips'}];
}
function attentionRows() {return attentionItems().map(a=>`<a class="attention-row" ${a.page==='agenda'?'data-ac-open="dates"':''} href="#${a.page}">${emblem(a.icon==="doc"?"finance":a.icon)}<b>${a.n}</b><span>${a.label}</span>${icon('arrow')}</a>`).join('');}
function toolbar(actions='') {return `<div class="list-toolbar"><label class="search-field">${icon('search')}<input id="search" type="search" placeholder="KAYITLARDA ARA" aria-label="KAYITLARDA ARA" value="${e(view.search)}"></label><div class="toolbar-actions">${actions}<button class="secondary" data-action="export">${icon('download')} EXCEL İÇİN İNDİR</button></div></div>`;}
function table(headers, rows) {
  if (!rows.length) return empty();
  const labels = headers.map(header => header || 'İŞLEMLER');
  const formatted = rows.map(row => {
    let column = 0;
    return row.replace('<tr>', '<tr role="row">').replace(/<td([^>]*)>/g, (_, attrs) => {
      const label = labels[column++] ?? 'BİLGİ';
      return `<td${attrs} role="cell" data-label="${e(label)}"><span class="cell-label" aria-hidden="true">${e(label)}</span>`;
    });
  });
  return `<div class="table-wrap"><table role="table"><caption class="sr-only">${names[view.page]} · ${e(labels.slice(0, 2).join(' / '))}</caption><thead role="rowgroup"><tr role="row">${labels.map(h => `<th scope="col" role="columnheader">${e(h)}</th>`).join('')}</tr></thead><tbody role="rowgroup">${formatted.join('')}</tbody></table></div>`;
}
function ordersPage() {return `<section class="list-surface">${toolbar('<button class="secondary" data-action="new-order">'+icon('plus')+' YENİ SİPARİŞ</button><button class="secondary" data-action="plan-trip">'+icon('truck')+' SEFER PLANLA</button>')}${table(['SİPARİŞ / MÜŞTERİ','GÜZERGÂH','ŞUBE','YÜK','TUTAR','DURUM'],currentOrders().map(o=>{const trip=data.trips.find(t=>t.orderIds.includes(o.id));return `<tr><td><b>${e(o.code)}</b><small>${e(find('customers',o.customerId)?.name)}</small></td><td>${e(o.origin)} → ${e(o.destination)}</td><td>${e(o.branch)}</td><td>${e(o.type)}<small>${o.weight} TON</small></td><td>${money(o.amount,o.currency)}</td><td>${trip?`<button class="cell-link" data-detail-trip="${e(trip.id)}">${e(trip.code)} ${icon('arrow')}</button>`:`<button class="cell-link" data-edit-order="${e(o.id)}">DÜZENLE · PLANLAMA BEKLİYOR ${icon('arrow')}</button>`}</td></tr>`;}))}<p class="section-note">${data.orders.filter(o=>!data.trips.some(t=>t.orderIds.includes(o.id))).length} SİPARİŞ SEFER PLANLAMASI BEKLİYOR.</p></section>`;}
function tripsPage() {return `<section class="list-surface">${toolbar('<button class="secondary" data-action="plan-trip">'+icon('plus')+' SEFER PLANLA</button>')}${tabs()}${table(['SEFER / GÜZERGÂH','ARAÇ / SÜRÜCÜ','ALAN → YÜRÜTEN ŞUBE','YÜK','DURUM',''],currentTrips().map(t=>`<tr><td><b>${e(t.code)}</b><small>${e(t.origin)} → ${e(t.destination)}</small></td><td>${e(vehicle(t)?.plate)}<small>${e(find('drivers',t.driverId)?.name)} · ${vehicle(t)?.carrierId?'TAŞIYICI':'ÖZMAL'}</small></td><td>${e(t.owner)} → ${e(t.executor)}<small>İÇ BEDEL: ${money(t.transfer,t.currency)}</small></td><td>${isPartial(t)?'PARSİYEL':'KOMPLE'}<small>${t.orderIds.length} SİPARİŞ</small></td><td>${badge(t.status)}</td><td><button class="secondary compact" data-detail-trip="${e(t.id)}">İNCELE ${icon('arrow')}</button></td></tr>`))}</section>`;}
function financePage() {
  const t=totals(data,{branch:view.branch,currency:view.currency,period:view.period});
  const carriers=scopeTrips(data,view.branch,'ALL').filter(t=>vehicle(t)?.carrierId);
  const expenses=data.expenses.filter(x=>!x.rejected&&(view.branch==='ALL'||x.branch===view.branch)&&(view.period==='ALL'||x.date.startsWith(view.period)));
  const movements=data.payments.filter(x=>(view.branch==='ALL'||x.branch===view.branch)&&(view.period==='ALL'||x.date.startsWith(view.period)));
  return `<div class="finance-metrics">${metric('MÜŞTERİ ALACAKLARI',money(t.receivable,view.currency))}${metric('SEFER GİDERLERİ',money(t.cost,view.currency))}${metric('DÖNEM KÂRI',money(t.profit,view.currency))}</div><section class="integration-note">${icon('doc')}<div><b>RESMÎ FATURA KESİMİ İÇİN HİZMET BAĞLANTISI GEREKİYOR</b><p>BU ÖRNEKTE FATURA OLUŞTURULMAZ VEYA GÖNDERİLMEZ. TUTARLAR VERGİ HESABI İÇERMEYEN İŞLETME KAYITLARIDIR.</p></div></section>
  <section class="list-surface"><div class="panel-heading"><div><h2>TAHSİLAT TAKVİMİ</h2><a class="text-link" data-ac-open="dates" href="#agenda">VADE VE BELGELER</a> · <a class="text-link" data-ac-open="ledger" href="#agenda">CARİ EKSTRE</a></div><button class="primary" data-action="payment">${icon('plus')} TAHSİLAT KAYDET</button></div>${toolbar()}${table(['SİPARİŞ / MÜŞTERİ','ŞUBE','VADE','TOPLAM','TAHSİL EDİLEN','KALAN'],currentOrders().map(o=>`<tr><td><b>${e(o.code)}</b><small>${e(find('customers',o.customerId)?.name)}</small></td><td>${e(o.branch)}</td><td class="${o.due<isoToday()&&o.paid<o.amount?'danger-text':''}">${dateLabel(o.due)}</td><td>${money(o.amount,o.currency)}</td><td>${money(o.paid,o.currency)}</td><td>${money(o.amount-o.paid,o.currency)}</td></tr>`))}</section>
  <section class="list-surface below"><div class="panel-heading"><div><h2>TAŞIYICI HESAPLARI</h2><p class="section-note">TÜM TARİHLERDEKİ SEFER BEDELLERİ VE KALAN BORÇLAR</p></div><button class="secondary" data-action="carrier-payment">${icon('plus')} TAŞIYICI ÖDEMESİ</button></div>${table(['TAŞIYICI','SEFER','YÜRÜTEN ŞUBE','TAŞIMA BEDELİ','ÖDENEN','KALAN'],carriers.map(t=>`<tr><td>${e(carrierName(vehicle(t).carrierId))}</td><td>${e(t.code)}</td><td>${e(t.executor)}</td><td>${money(t.cost,t.currency)}</td><td>${money(t.paid??0,t.currency)}</td><td>${money(t.cost-(t.paid??0),t.currency)}</td></tr>`))}</section>
  <section class="list-surface below"><div class="panel-heading"><h2>EK SEFER GİDERLERİ</h2><div class="toolbar-actions"><button class="secondary" data-action="fuel-prices">YAKIT FİYATLARI</button><button class="secondary" data-action="expense">${icon('plus')} GİDER EKLE</button></div></div>${table(['TARİH','SEFER','GİDER TÜRÜ','ŞUBE','AÇIKLAMA','TUTAR'],expenses.map(x=>`<tr><td>${dateLabel(x.date)}</td><td>${e(find('trips',x.tripId)?.code)}</td><td>${x.wage?'SÜRÜCÜ HAKEDİŞİ':e(x.category)}</td><td>${e(x.branch)}</td><td>${e(x.notes)}</td><td>${money(x.amount,x.currency)}</td></tr>`))}<p class="section-note">SEFERDEKİ BAŞLANGIÇ GİDERİNE EKLENİR. GİDERİN KURU KAYITLA BİRLİKTE KORUNUR.</p></section>
  <section class="list-surface below"><div class="panel-heading"><h2>TAHSİLAT VE ÖDEME HAREKETLERİ</h2></div>${table(['TARİH','İŞLEM','BAĞLI KAYIT','ŞUBE','YÖNTEM','TUTAR'],movements.map(x=>`<tr><td>${dateLabel(x.date)}</td><td>${x.side==='customer'?'MÜŞTERİ TAHSİLATI':'TAŞIYICI ÖDEMESİ'}</td><td>${e(find(x.side==='customer'?'orders':'trips',x.referenceId)?.code)}</td><td>${e(x.branch)}</td><td>${e(x.method)}</td><td>${money(x.amount,x.currency)}</td></tr>`))}<p class="section-note">BAŞLANGIÇ ÖRNEKLERİNDEKİ AÇILIŞ BAKİYELERİ AYRI HAREKET SATIRI DEĞİLDİR. YENİ TAHSİLAT VE ÖDEMELER BURADA GÖRÜNÜR.</p></section>`;
}

function tripProfitReport() {
  return `<section class="list-surface below"><div class="panel-heading"><h2>SEFER BAZINDA KÂRLILIK</h2><span class="eyebrow">SEFERİN TÜM TARİHLERDEKİ GİDERLERİ</span></div>${table(['SEFER / GÜZERGÂH','TAŞIMA','GELİR','TOPLAM MALİYET','KÂR'],scopeTrips(data,view.branch,view.period).map(t=>{const income=tripRevenue(data,t,view.currency,rates()),cost=totalTripCost(data,t,view.currency,rates());return `<tr><td><b>${e(t.code)}</b><small>${e(t.origin)} → ${e(t.destination)}</small></td><td>${t.international?'ULUSLARARASI':'YURT İÇİ'}<small>${isPartial(t)?'PARSİYEL':'KOMPLE'}</small></td><td>${money(income,view.currency)}</td><td>${money(cost,view.currency)}</td><td class="${income<cost?'danger-text':'gold-text'}">${money(income-cost,view.currency)}</td></tr>`;}))}<p class="section-note">SEFER GELİRİ BAĞLI SİPARİŞLERDEN HESAPLANIR. HENÜZ SEFERE BAĞLANMAYAN SİPARİŞLER FİRMA ÖZETİNDE YER ALIR; BU TABLODA YER ALMAZ.</p></section>`;
}

function reportsPage() {
  const t=totals(data,{branch:view.branch,currency:view.currency,period:view.period,rates:rates()});
  return `<div class="report-controls"><label>KUR GÖRÜNÜMÜ<select data-filter="rateMode">${options([['transaction','İŞLEM TARİHİNDEKİ KUR'],['report','SEÇİLEN TARİHİN ÖRNEK KURU']],view.rateMode)}</select></label>${view.rateMode==='report'?`<label>RAPOR TARİHİ<select data-filter="rateDate">${options(reportRateSets.map(r=>[r.date,dateLabel(r.date)]),view.rateDate)}</select></label>`:''}<button class="secondary" data-action="print">${icon('doc')} YAZDIR / PDF KAYDET</button><button class="secondary" data-action="export">${icon('download')} EXCEL İÇİN İNDİR</button></div><p class="section-note">SİPARİŞ VE SEFER BEDELLERİNE DAYALI PLANLAMA ÖZETİDİR. VERGİ VE KUR FARKI HESAPLANMAZ. KURLAR ÖRNEKTİR; PİYASA VERİSİ DEĞİLDİR. ${view.rateMode==='report'?'BU RAPORDAKİ KUR: '+Object.entries(rates()).map(([c,v])=>`${c} = ${v} TL`).join(' · '):'KAYIT ANINDAKİ KURLAR KORUNUR.'}</p><div class="finance-metrics">${metric('TOPLAM GELİR',money(t.revenue,view.currency))}${metric('TOPLAM GİDER',money(t.cost,view.currency))}${metric('NET KÂR',money(t.profit,view.currency))}</div><section class="list-surface"><div class="panel-heading"><h2>ŞUBE BAZINDA SONUÇLAR</h2><span class="eyebrow">${view.currency==='TRY'?'TL':view.currency}</span></div>${table(['ŞUBE','GELİR','GİDER','NET KÂR','MÜŞTERİ ALACAĞI'],(view.branch==='ALL'?branchNames(data):[view.branch]).map(b=>{const r=totals(data,{branch:b,currency:view.currency,period:view.period,rates:rates()});return `<tr><td><b>${e(b)}</b></td><td>${money(r.revenue,view.currency)}</td><td>${money(r.cost,view.currency)}</td><td class="${r.profit<0?'danger-text':'gold-text'}">${money(r.profit,view.currency)}</td><td>${money(r.receivable,view.currency)}</td></tr>`;}))}<p class="section-note">İÇ TAŞIMA BEDELLERİ ŞUBELERDE GELİR / GİDERDİR. FİRMA TOPLAMINDA KARŞILIKLI KAYITLAR ÇIKARILIR.</p></section>${tripProfitReport()}`;
}
function directoryPage(page) {
  const config={fleet:{key:'vehicles',label:'ARAÇ',heads:['ÇEKİCİ / DORSE','ŞUBE','KAYNAK','KAPASİTE','MUAYENE / SİGORTA','DURUM']},drivers:{key:'drivers',label:'SÜRÜCÜ',heads:['SÜRÜCÜ','ŞUBE','KAYNAK','EHLİYET','EHLİYET / SAĞLIK RAPORU','DURUM']},carriers:{key:'carriers',label:'TAŞIYICI',heads:['TAŞIYICI','ŞEHİR / VADE','BANKA / HESAP','KALAN BORÇ']},customers:{key:'customers',label:'MÜŞTERİ',heads:['MÜŞTERİ','ŞEHİR','TÜR','KAYITLI ADRESLER']},branches:{key:'branches',label:'ŞUBE',heads:['ŞUBE','ŞEHİR','GELİR','GİDER','NET KÂR']}}[page];
  const freeV=new Set(availableVehicles(data).map(v=>v.id));const freeD=new Set(availableDrivers(data).map(v=>v.id));
  const records=data[config.key].filter(x=>Boolean(x.archived)===view.archived&&(view.branch==='ALL'||!x.branch||x.branch===view.branch)&&upper(Object.values(x).join(' ')).includes(upper(view.search)));
  const sure=iso=>{const g=kalanGun(iso,isoToday());return `<span class="ls-tarih ${g===null?'':g<0?'gecti':g<=30?'yakin':'iyi'}"${g===null?'':` data-kalan="${g<0?`${-g} GÜN GEÇTİ`:g===0?'BUGÜN':`${g} GÜN`}"`}>${dateLabel(iso)}</span>`;};
  const harf=x=>`<td class="ls-ana" data-harf="${e(basHarf(x.name))}">`;
  const actions=x=>`<td class="card-actions">${x.archived?`<button class="secondary compact" data-restore-card="${e(x.id)}" data-card-type="${config.key}" aria-label="${e(x.name??x.plate)} KARTINI GERİ AL">GERİ AL</button>`:`<button class="secondary compact" data-edit-card="${e(x.id)}" data-card-type="${config.key}" aria-label="${e(x.name??x.plate)} KARTINI DÜZENLE">DÜZENLE</button><button class="cell-link" data-archive-card="${e(x.id)}" data-card-type="${config.key}" aria-label="${e(x.name??x.plate)} KARTINI ARŞİVLE">ARŞİVLE</button>`}</td>`;
  const rows=records.map(x=>{
    let cells;
    if(page==='fleet')cells=`<td class="ls-ana"><span class="ls-plaka"><b>${e(x.plate)}</b></span><small>${e(x.trailer)}</small>${x.driverId&&find('drivers',x.driverId)?`<small>SÜRÜCÜ · ${e(find('drivers',x.driverId).name)}</small>`:''}</td><td>${e(x.branch)}</td><td>${e(carrierName(x.carrierId))}</td><td>${x.capacity} TON</td><td><span class="record-detail-label">MUAYENE</span>${sure(x.inspection)}<small><span class="record-detail-label">SİGORTA</span>${sure(x.insurance??x.inspection)}</small></td><td>${badge(x.archived?'ARŞİV':freeV.has(x.id)?'MÜSAİT':'SEFERDE')}</td>`;
    else if(page==='drivers')cells=`${harf(x)}<b>${e(x.name)}</b>${x.archived?'':driverLink(x.id)}</td><td>${e(x.branch)}</td><td>${e(carrierName(x.carrierId))}</td><td>${e(x.licence)}</td><td><span class="record-detail-label">EHLİYET</span>${sure(x.expiry)}<small><span class="record-detail-label">SAĞLIK RAPORU</span>${sure(x.healthExpiry??x.expiry)}</small></td><td>${badge(x.archived?'ARŞİV':freeD.has(x.id)?'MÜSAİT':'SEFERDE')}</td>`;
    else if(page==='carriers')cells=`${harf(x)}<b>${e(x.name)}</b></td><td>${e(x.city)}<small>${e(x.terms)}</small></td><td>${e(x.bank)}<small>${e(x.iban)}</small></td><td>${Object.entries(carrierBalance(data,x.id)).filter(([,v])=>v).map(([c,v])=>`<small>${money(v,c)}</small>`).join('')||'—'}</td>`;
    else if(page==='branches'){const r=totals(data,{branch:x.name,currency:view.currency,period:view.period});cells=`${harf(x)}<b>${e(x.name)}</b>${x.archived?'<small>ARŞİV</small>':''}</td><td>${e(x.city)}</td><td>${money(r.revenue,view.currency)}</td><td>${money(r.cost,view.currency)}</td><td>${money(r.profit,view.currency)}</td>`;}
    else cells=`${harf(x)}<b>${e(x.name)}</b></td><td>${e(x.city)}</td><td>${e(x.kind)}</td><td>${(x.addresses??[]).map(a=>`<small>${e(a)}</small>`).join('')||'—'}</td>`;
    return `<tr>${cells}${actions(x)}</tr>`;
  });
  const all=data[config.key].filter(x=>!x.archived&&(view.branch==='ALL'||!x.branch||x.branch===view.branch));
  const soon=x=>[x.inspection,x.insurance,x.expiry,x.healthExpiry].some(d=>{const g=kalanGun(d,isoToday());return g!==null&&g<=30;});
  const ozet=[['TOPLAM '+config.label,all.length,'']];
  if(page==='fleet'||page==='drivers'){const free=page==='fleet'?freeV:freeD;ozet.push(['MÜSAİT',all.filter(x=>free.has(x.id)).length,'iyi'],['SEFERDE',all.filter(x=>!free.has(x.id)).length,'mavi'],['BELGESİ 30 GÜNDE BİTEN',all.filter(soon).length,'uyari']);}
  if(page==='customers')ozet.push(['GÖNDERİCİ',all.filter(x=>upper(x.kind).includes('GÖNDERİCİ')).length,''],['ALICI',all.filter(x=>upper(x.kind).includes('ALICI')).length,'']);
  if(page==='carriers')ozet.push(['BORCU OLAN',all.filter(x=>Object.values(carrierBalance(data,x.id)).some(v=>v>0)).length,'uyari']);
  const ozetHTML=view.archived?'':`<div class="ls-ozet">${ozet.map(([k,v,c])=>`<div class="${c}${c==='uyari'&&!v?' yok':''}"><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
  return `<section class="list-surface">${toolbar(`<button class="secondary" data-action="toggle-archive">${view.archived?'AKTİF KARTLAR':'ARŞİVİ GÖSTER'}</button><button class="secondary" data-new-card="${config.key}">${icon('plus')} ${config.label} EKLE</button>`)}${view.archived?'<p class="archive-label">ARŞİVLENEN KARTLAR · GERİ ALABİLİRSİNİZ</p>':''}${ozetHTML}${table([...config.heads,'İŞLEMLER'],rows)}<p class="section-note">KARTLAR KALICI SİLİNMEZ. ARŞİVLENEN KARTLARIN GEÇMİŞ İŞLEMLERİ KORUNUR. ${page==='branches'?'AYRINTILI KUR VE ŞUBE KARŞILAŞTIRMALARI RAPORLAR BÖLÜMÜNDEDİR.':''}</p></section>`;
}

function settingsPage() {
  return `<div class="settings-grid"><section class="list-surface"><div class="panel-heading"><h2>ÇALIŞMA ALANI</h2></div><div class="settings-body"><span class="status gold"><i></i> ${COMPANIES[companyId]} · YEREL ÖNİZLEME</span><p>İKİ ÖRNEK FİRMANIN KAYITLARI BU TARAYICIDA AYRI TUTULUR. BU, GÜVENLİ FİRMA GİRİŞİ VEYA KULLANICI YETKİSİ DEĞİLDİR. ORTAK KULLANIM VE SUNUCU YEDEKLEMESİ YOKTUR.</p><p>GERÇEK MÜŞTERİ VE BANKA BİLGİLERİNİ BU ÖRNEĞE GİRMEYİN. KALICI KAYIT SİLME İŞLEMİ YOKTUR.</p><p><a class="secondary" href="./surucu.html">SÜRÜCÜ EKRANINI AÇ · AYRI DENEME</a></p><p><a class="primary" href="./v5.html">YENİ EKRANLARI DENE</a></p><p><a class="primary" href="./mrn.html">MRN TAKİP MERKEZİ</a></p><div class="settings-actions"><button class="secondary" data-action="company">${icon('layers')} ÖRNEK FİRMA SEÇ</button><button class="secondary" data-action="backup">${icon('download')} YEREL YEDEĞİ İNDİR</button></div></div></section><section class="list-surface"><div class="panel-heading"><h2>YEREL İŞLEM GEÇMİŞİ</h2></div><div class="settings-body">${data.activity.slice(0,20).map(a=>`<div class="activity-row"><span>${new Date(a.at).toLocaleString('tr-TR')}</span><b>${e(a.text)}</b></div>`).join('')}</div></section></div>`;
}

function openDialog(content,kind='') {
  if (!dialog.open) dialogReturnFocus = focusPoint();
  dialog.innerHTML = content; dialog.dataset.kind = kind;
  if (!dialog.open) dialog.showModal();
  const firstField = dialog.querySelector('input:not([type="hidden"]), select, textarea');
  (firstField ?? dialog.querySelector('button,a'))?.focus();
}
function navigationDialog() {
  openDialog(`${dialogHeader('ÇALIŞMA ALANI', 'ANA MENÜ')}<nav class="mobile-navigation" aria-label="ANA BÖLÜMLER">${menu(globalThis.ntYetki).map(([grup,ids])=>`<h3>${grup}</h3>${ids.map(id=>`<a href="#${id}"${view.page===id?' aria-current="page"':''}>${emblem(id)}<span>${names[id]}</span>${icon('arrow')}</a>`).join('')}`).join('')}</nav>`, 'navigation');
}
function dialogHeader(kicker,title) {return `<div class="dialog-heading"><div>${emblem(view.page)}<span class="eyebrow">${kicker}</span><h2 id="dialog-title">${title}</h2></div><button class="icon-button" type="button" data-action="close" aria-label="KAPAT">${icon('close')}</button></div>`;}
function formFooter(label) {return `<p class="form-error" role="alert"></p><div class="dialog-footer"><span>YALNIZCA BU TARAYICIYA KAYDEDİLİR</span><button type="button" class="secondary" data-action="close">VAZGEÇ</button><button type="submit" class="primary">${label}</button></div>`;}
function field(label,html,wide=false) {return `<label class="field ${wide?'wide':''}"><span>${label}</span>${html.replace(/<(input|select|textarea)(?=[\s>])/,`<$1 aria-label="${e(label)}"`)}</label>`;}
function orderFromQuote(quote){
  if(find('customers',quote.customerId)?.archived||!branchNames(data,true).includes(quote.branch))return toast('ÖNCE MÜŞTERİ VE ŞUBE KARTINI ETKİNLEŞTİRİN.');
  orderDialog();
  const form=dialog.querySelector('#order-form');
  form.dataset.quote=quote.id;
  form.querySelector('#repeat-row')?.remove();
  dialog.querySelector('#dialog-title').textContent=quote.code+' · YENİ SİPARİŞ';
  for(const key of ['customerId','branch','origin','destination','amount','currency','weight','type']){
    const control=form.elements.namedItem(key);
    control.value=quote[key];control.readOnly=true;
    if(control.options)for(const option of control.options)option.disabled=!option.selected;
  }
  form.elements.notes.value=quote.code+' · '+quote.note;
  form.elements.due.focus();
}
function orderDialog(id='') {
  if(id&&data.trips.some(t=>t.orderIds.includes(id))){toast('SEFERE BAĞLI SİPARİŞ BU AŞAMADA DÜZENLENEMEZ.');return;}
  openDialog(`${dialogHeader('SİPARİŞ YÖNETİMİ','YENİ SİPARİŞ')}<form id="order-form"><div class="form-grid">${field('MÜŞTERİ',`<select name="customerId" required><option value="">MÜŞTERİ SEÇİN</option>${options(data.customers.filter(c=>!c.archived).map(c=>[c.id,c.name]))}</select>`,true)}${field('İŞİ ALAN ŞUBE',`<select name="branch">${branches(view.branch==='ALL'?'İSTANBUL':view.branch)}</select>`)}${field('YÜK TÜRÜ',`<select name="type">${options([['KOMPLE','KOMPLE'],['PARSİYEL','PARSİYEL']])}</select>`)}${field('YÜKLEME ŞEHRİ','<input name="origin" maxlength="60" required placeholder="ÖR. İSTANBUL">')}${field('TESLİM ŞEHRİ','<input name="destination" maxlength="60" required placeholder="ÖR. BERLİN">')}${field('YÜK AĞIRLIĞI / TON','<input name="weight" type="number" min="0.01" max="1000" step="0.01" required>')}${field('SİPARİŞ TARİHİ',`<input name="date" type="date" required value="${isoToday()}">`)}${field('MÜŞTERİ ÜCRETİ','<input name="amount" type="number" min="0.01" max="999999999" step="0.01" required>')}${field('PARA BİRİMİ',`<select name="currency">${currencies(view.currency)}</select>`)}${field('TAHSİL EDİLEN','<input name="paid" type="number" min="0" max="999999999" step="0.01" value="0" required>')}${field('ÖDEME VADESİ',`<input name="due" type="date" value="${isoToday()}" required>`)}<div class="wide form-section-label">İŞLEM TARİHİNDEKİ KURLAR · 1 BİRİMİN TL KARŞILIĞI</div>${field('1 EUR / TL',`<input name="EUR" type="number" min="0.0001" step="0.0001" value="${sampleRates.EUR}" required>`)}${field('1 USD / TL',`<input name="USD" type="number" min="0.0001" step="0.0001" value="${sampleRates.USD}" required>`)}<p class="wide section-note">KURLAR ÖRNEKTİR. GİRDİĞİNİZ KURLAR BU KAYITLA BİRLİKTE KORUNUR.</p>${field('NOT','<textarea name="notes" rows="2" maxlength="500" placeholder="YÜK VE TESLİMAT NOTU"></textarea>',true)}</div>${formFooter('SİPARİŞİ KAYDET')}</form>`,'order');
  const form=dialog.querySelector('form');form.dataset.recordId=id;
  if(!id){
    const templates=data.orders.filter(x=>branchNames(data,true).includes(x.branch)&&!find('customers',x.customerId)?.archived&&(view.branch==='ALL'||x.branch===view.branch));
    if(templates.length){
      const row=document.createElement('div');row.id='repeat-row';row.className='wide';
      row.innerHTML=field('ESKİ SİPARİŞTEN DOLDUR · YENİ KAYIT','<select><option value="">BOŞ FORM</option>'+options(templates.map(x=>[x.id,x.code+' · '+x.origin+' / '+x.destination]))+'</select>',true);
      form.querySelector('.field').after(row);
      row.querySelector('select').onchange=ev=>{
        const x=templates.find(r=>r.id===ev.target.value);
        form.reset();
        if(!x)return;
        ev.target.value=x.id;
        for(const k of ['customerId','branch','origin','destination','weight','amount','type','currency'])form.elements.namedItem(k).value=x[k];
        form.elements.amount.focus();
      };
    }
  }
  if(id){const order=find('orders',id);dialog.querySelector('#dialog-title').textContent=`DÜZENLE · ${order.code}`;for(const [key,value] of Object.entries(order)){const control=form.elements.namedItem(key);if(control&&typeof value!=='object')control.value=value;}form.elements.EUR.value=order.rates.EUR;form.elements.USD.value=order.rates.USD;form.elements.paid.readOnly=true;if(order.paid>0)for(const option of form.elements.currency.options)option.disabled=!option.selected;}
}
function quickLoad(extra=false){
  return `<div class="qs-load"><div class="qs-grid">${field('MÜŞTERİ',`<select name="customerId" required><option value="">MÜŞTERİ SEÇİN</option>${options(data.customers.filter(c=>!c.archived).map(c=>[c.id,c.name]))}</select>`,true)}${field('NEREDEN','<input name="origin" maxlength="60" required placeholder="ÖR. İSTANBUL">')}${field('NEREYE','<input name="destination" maxlength="60" required placeholder="ÖR. BERLİN">')}${field('AĞIRLIK / TON','<input name="weight" type="number" min="0.01" max="1000" step="0.01" required>')}${field('YÜK TÜRÜ',`<select name="type">${options([['KOMPLE','KOMPLE'],['PARSİYEL','PARSİYEL']])}</select>`).replace('class="field ','class="field qs-type ')}${field('MÜŞTERİ ÜCRETİ','<input name="amount" type="number" min="0.01" max="999999999" step="0.01" required>')}${field('PARA BİRİMİ',`<select name="currency">${currencies(view.currency)}</select>`)}</div>${extra?'<button type="button" class="secondary qs-remove" data-action="remove-load">BU YÜKÜ ÇIKAR</button>':''}</div>`;
}
function quickSum(){
  const f=dialog.querySelector('#quick-form');if(!f)return;
  const rows=[...f.querySelectorAll('.qs-load')].map(r=>Object.fromEntries(['origin','destination','amount','currency'].map(k=>[k,r.querySelector(`[name="${k}"]`).value])));
  f.classList.toggle('qs-many',rows.length>1);
  const rates={TRY:1,EUR:Number(f.elements.EUR.value),USD:Number(f.elements.USD.value)};
  const cur=f.elements.costCurrency.value;
  f.querySelector('#qs-route').textContent=upper(rows[0].origin&&rows.at(-1).destination?`${rows[0].origin} → ${rows.at(-1).destination}`:'GÜZERGÂH BEKLENİYOR');
  const kar=hizliKar(rows,f.elements.cost.value,cur,rates,cur);
  f.querySelector('#qs-profit').textContent=Number.isFinite(kar)?`KÂR ${money(kar,cur)}`:'KURU KONTROL EDİN';
  f.querySelector('#qs-rate').textContent=`1 EUR = ${rates.EUR} TL · 1 USD = ${rates.USD} TL`;
}
function quickDialog(){
  const freeV=availableVehicles(data),freeD=availableDrivers(data);
  if(!freeV.length||!freeD.length){toast('MÜSAİT ARAÇ VEYA SÜRÜCÜ YOK. ÖNCE ARAÇ / SÜRÜCÜ EKLEYİN.');return;}
  const head=(no,title,hint)=>`<header><b>${no}</b><h3>${title}</h3><small>${hint}</small></header>`;
  openDialog(`${dialogHeader('TEK EKRANDA','YENİ SEFER')}<form id="quick-form" class="qs">
  <section class="qs-box">${head(1,'YÜK','MÜŞTERİ SEÇİNCE SON İŞİN BİLGİLERİ HAZIR GELİR')}<div id="qs-loads">${quickLoad()}</div><button type="button" class="qs-add" data-action="add-load">+ BAŞKA YÜK EKLE (PARSİYEL)</button></section>
  <section class="qs-box">${head(2,'ARAÇ','PLAKAYI SEÇİNCE SÜRÜCÜSÜ KENDİLİĞİNDEN GELİR')}<div class="qs-grid">${field('PLAKA',`<select name="vehicleId" required><option value="">MÜSAİT ARAÇ SEÇİN</option>${options(freeV.map(v=>[v.id,`${v.plate} · ${carrierName(v.carrierId)}`]))}</select>`,true)}${field('SÜRÜCÜ',`<select name="driverId" required><option value="">MÜSAİT SÜRÜCÜ SEÇİN</option>${options(freeD.map(d=>[d.id,`${d.name} · ${carrierName(d.carrierId)}`]))}</select>`)}${field('ÇIKIŞ TARİHİ',`<input name="date" type="date" required value="${isoToday()}">`)}</div></section>
  <section class="qs-box">${head(3,'GİDER','BOŞ BIRAKILABİLİR, SONRA EKLENİR')}<div class="qs-grid">${field('SEFER GİDERİ / TAŞIYICI BEDELİ','<input name="cost" type="number" min="0" max="999999999" step="0.01" placeholder="0">')}${field('GİDER PARA BİRİMİ',`<select name="costCurrency">${currencies(view.currency)}</select>`)}<div class="field wide"><span>KUR · AYRINTILARDAN DEĞİŞTİRİLEBİLİR</span><output id="qs-rate"></output></div></div></section>
  <details class="qs-more"><summary>DİĞER AYRINTILAR · ŞUBE · VADE · TAHSİLAT · KUR · NOT</summary><div class="qs-grid">${field('İŞİ ALAN ŞUBE',`<select name="branch"><option value="">ARACIN ŞUBESİ</option>${branches('')}</select>`)}${field('YÜRÜTEN ŞUBE',`<select name="executor"><option value="">AYNI ŞUBE</option>${branches('')}</select>`)}${field('ŞUBELER ARASI İÇ TAŞIMA BEDELİ','<input name="transfer" type="number" min="0" max="999999999" step="0.01" placeholder="0">')}${field('TAŞIMA ALANI',`<select name="international">${options([['','KENDİLİĞİNDEN'],['false','YURT İÇİ'],['true','ULUSLARARASI']])}</select>`)}${field('TAHSİL EDİLEN','<input name="paid" type="number" min="0" max="999999999" step="0.01" placeholder="0">')}${field('MÜŞTERİ ÖDEME VADESİ','<input name="due" type="date">')}${field('TAŞIYICI ÖDEME VADESİ','<input name="payDue" type="date">')}${field('1 EUR / TL',`<input name="EUR" type="number" min="0.0001" step="0.0001" value="${sampleRates.EUR}" required>`)}${field('1 USD / TL',`<input name="USD" type="number" min="0.0001" step="0.0001" value="${sampleRates.USD}" required>`)}${field('NOT','<textarea name="notes" maxlength="500"></textarea>',true)}</div></details>
  <p class="form-error" role="alert"></p><div class="qs-foot"><span><small id="qs-route"></small><b id="qs-profit"></b></span><button type="button" class="secondary" data-action="close">VAZGEÇ</button><button type="submit" class="primary">SEFERİ AÇ</button></div></form>`,'trip');
  quickSum();seferSusle(dialog);
}
function afterTrip(id){
  const t=find('trips',id);if(!t)return;
  const url='./evrak.html?'+new URLSearchParams({firma:companyId,sefer:t.id});
  openDialog(`${dialogHeader('SEFER HAZIR',e(t.code)+' AÇILDI')}<div class="detail-route"><span>${e(t.origin)}</span> → <span>${e(t.destination)}</span></div><p class="qs-line">${e(vehicle(t)?.plate)} · ${e(find('drivers',t.driverId)?.name)} · ${dateLabel(t.date)}</p><h3 class="detail-subtitle">SIRADAKİ ADIMLAR</h3><div class="qs-steps"><div class="done"><b>✓ SEFER AÇILDI</b><small>${t.orderIds.map(o=>e(find('orders',o)?.code)).join(' · ')} OLUŞTU</small></div><a class="next" href="${e(url.replace('evrak.html','dorse.html'))}&amp;model=TENTEL%C4%B0%20DORSE"><b>YÜKLEME PLANI</b><small>ŞİMDİ YAP →</small></a><a target="_blank" rel="noopener" href="${e(url)}"><b>EVRAKLAR</b><small>CMR · LADELIST</small></a><a href="${e(url.replace('evrak.html','mrn.html'))}"><b>T1 / T2 TAKİBİ</b><small>MRN EKLE</small></a></div><div class="dialog-footer"><button class="secondary" data-detail-trip="${e(t.id)}">SEFER DETAYI</button><button class="secondary" data-action="close">KAPAT</button></div>`,'after');
}
function tripDialog() {
  const pending=data.orders.filter(o=>!data.trips.some(t=>t.orderIds.includes(o.id)));
  if(!pending.length) {toast('ÖNCE SEFERE ATANMAMIŞ BİR SİPARİŞ EKLEYİN.');return;}
  const freeV=availableVehicles(data),freeD=availableDrivers(data);
  openDialog(`${dialogHeader('OPERASYON PLANLAMA','YENİ SEFER')}<form id="trip-form"><div class="form-grid"><div class="field wide"><span>TAŞINACAK SİPARİŞLER · AYNI ŞUBEYE AİT YÜKLERİ SEÇİN</span><div class="order-choices">${pending.map(o=>`<label><input type="checkbox" name="orderIds" value="${e(o.id)}"><span><b>${e(o.code)} · ${e(o.origin)} → ${e(o.destination)}</b><small>${e(o.branch)} · ${o.weight} TON · ${money(o.amount,o.currency)}</small></span></label>`).join('')}</div></div>${field('YÜRÜTEN ŞUBE',`<select name="executor">${branches(view.branch==='ALL'?'İSTANBUL':view.branch)}</select>`)}${field('TAŞIMA ALANI',`<select name="international">${options([['false','YURT İÇİ'],['true','ULUSLARARASI']])}</select>`)}${field('ARAÇ',`<select name="vehicleId" required><option value="">MÜSAİT ARAÇ SEÇİN</option>${options(freeV.map(v=>[v.id,`${v.plate} · ${carrierName(v.carrierId)}`]))}</select>`)}${field('SÜRÜCÜ',`<select name="driverId" required><option value="">MÜSAİT SÜRÜCÜ SEÇİN</option>${options(freeD.map(d=>[d.id,`${d.name} · ${carrierName(d.carrierId)}`]))}</select>`)}${field('BAŞLANGIÇ ŞEHRİ','<input name="origin" maxlength="60" required>')}${field('SON TESLİM ŞEHRİ','<input name="destination" maxlength="60" required>')}${field('ÇIKIŞ TARİHİ',`<input name="date" type="date" required value="${isoToday()}">`)}${field('GİDER PARA BİRİMİ',`<select name="currency">${currencies(view.currency)}</select>`)}${field('SEFER GİDERİ / TAŞIYICI BEDELİ','<input name="cost" type="number" min="0" max="999999999" step="0.01" value="0" required>')}${field('ŞUBELER ARASI İÇ TAŞIMA BEDELİ','<input name="transfer" type="number" min="0" max="999999999" step="0.01" value="0" required>')}${field('1 EUR / TL',`<input name="EUR" type="number" min="0.0001" step="0.0001" value="${sampleRates.EUR}" required>`)}${field('1 USD / TL',`<input name="USD" type="number" min="0.0001" step="0.0001" value="${sampleRates.USD}" required>`)}${field('TAŞIYICI ÖDEME VADESİ · İSTEĞE BAĞLI','<input type="date" name="payDue">',true)}<p class="section-note wide">BİRDEN FAZLA YÜK AYNI SEFERDE TAŞINABİLİR. ARAÇ VE SÜRÜCÜ AYNI TAŞIYICIYA AİT OLMALI; TOPLAM YÜK KAPASİTEYİ AŞMAMALI. KURLAR ÖRNEKTİR.</p></div>${formFooter('SEFERİ PLANLA')}</form>`,'trip');
  installPlanCheck(dialog.querySelector('#trip-form'),data,e);
}
function driverLink(id){
  return '<a class="secondary connect" target="_blank" rel="noopener" href="'+e(driverURL(companyId,id))+'">BAĞLI EKRANI AÇ ↗</a>';
}
function fieldPanel(t){
  const s=assignment(data,t);
  const proof=(label,v)=>!v?'':v==='sample'?'<p>ÖRNEK CMR · '+e(t.code)+'</p>':
    /^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(v)?'<details><summary>'+label+' · GÖRÜNTÜLE</summary><img alt="'+label+'" src="'+v+'"></details>':'';
  return `<section class="field-panel">
    <h3>SÜRÜCÜ BAĞLANTISI · ${e(find('drivers',t.driverId)?.name)}</h3>
    <p>${COMPANIES[companyId]} · AYNI TARAYICIDA DENEME · GPS KAPALI</p>
    ${driverLink(t.driverId)}
    <p>${s.phase==='pause'?'MOLADA':s.phase==='arrival'?'TESLİMAT NOKTASINDA':e(t.status)} · ${s.breaks.length} MOLA</p>
    ${s.expenses.map(x=>'<p>'+e(x.category)+' · '+new Intl.NumberFormat('tr-TR',{style:'currency',currency:x.currency}).format(x.amount)+' · '+e(x.branch)+'</p>').join('')}
    ${s.orders.filter(o=>o.proof).map(o=>'<h3>'+e(o.code)+' · EVRAKLAR</h3>'+proof('CMR',o.proof.photo)+proof('DENEME İMZASI',o.proof.signature)).join('')}
    <form id="dispatch-chat" data-trip="${e(t.id)}">
      <div class="thread" role="log">${conversation(t,e)}</div>
      <label class="field"><span>SÜRÜCÜYE MESAJ</span><input name="body" required maxlength="400" autocomplete="off"></label>
      <p class="form-error" role="alert"></p><button class="primary">MESAJ GÖNDER</button>
    </form></section>`;
}
function refreshCompany(){
  if(localStorage.getItem(storageKey())===snapshot)return;
  const chat=dialog.open && dialog.querySelector('#dispatch-chat');
  if(dialog.open&&!chat)return;
  data=load();
  render();
  if(chat){
    const id=chat.dataset.trip,draft=chat.elements.body.value,top=dialog.scrollTop;
    const active=document.activeElement,typing=active===chat.elements.body;
    detailTrip(id);
    const input=dialog.querySelector('#dispatch-chat input');
    if(input)input.value=draft;
    if(typing)input?.focus({preventScroll:true});
    dialog.scrollTop=top;
  }
  toast('MERKEZ KAYITLARI GÜNCELLENDİ.');
}
window.addEventListener('pageshow',event=>{if(event.persisted&&view.page==='loading'){data=load();render();}});
window.addEventListener('storage',event=>{if(event.key===storageKey())refreshCompany();});
dialog.addEventListener('close',()=>{if(!dialog.open&&!storageWarning)refreshCompany();});
function documentLinks(t){
  const url='./evrak.html?'+new URLSearchParams({firma:companyId,sefer:t.id});
  return `<section class="documents"><h3>YÜKLEME VE SEFER EVRAKLARI</h3><a class="primary" href="${e(url.replace('evrak.html','mrn.html'))}">MRN TAKİBİ</a><a class="secondary" data-ac-open="files" data-file-order="${e(t.orderIds[0])}" href="#agenda">SİPARİŞ DOSYALARI</a><a class="primary" href="${mapURL(t,view.branch)}">SEFER HARİTASI · ADRESLER</a>
    <a class="primary" href="${e(url.replace('evrak.html','dorse.html'))}&amp;model=TENTEL%C4%B0%20DORSE">YÜKLEMEYİ AÇ →</a>
    <a class="primary" target="_blank" rel="noopener" href="${e(url.replace('evrak.html','dorse.html'))}">3B YÜKLEME PLANI ↗</a>
    <a class="primary" target="_blank" rel="noopener" href="${e(url)}">LADELIST · YATAY A4 ↗</a>
    <a class="secondary" target="_blank" rel="noopener" href="${e(url)}&amp;tur=cmr">CMR · DİKEY A4 · ${t.orderIds.length} ADET ↗</a>
    <small>ÖRNEK BELGELER · ÖNİZLEME VE PDF</small></section>`;
}
// TEK SEFER KARTI: durum tek düğmeyle ilerler; yükler, giderler, evrak ve mesajlar sekmelerde durur.
let tripTab='loads';
const TRIP_TABS=[['loads','YÜKLER'],['costs','GİDERLER'],['docs','EVRAK'],['chat','MESAJ'],['info','BİLGİ']];
function detailTrip(id,tab=tripTab) {
  const t=find('trips',id);if(!t)return;
  tripTab=TRIP_TABS.some(x=>x[0]===tab)?tab:'loads';
  const next=STATUSES[STATUSES.indexOf(t.status)+1],step=STATUSES.indexOf(t.status);
  const revenue=tripRevenue(data,t,view.currency),cost=totalTripCost(data,t,view.currency),profit=revenue-cost;
  const costs=data.expenses.filter(x=>x.tripId===t.id);
  const loads=t.orderIds.map(id=>{const o=find('orders',id);const status=deliveryStatus(data,o);const nextDelivery=status==='BEKLİYOR'?'YÜKLENDİ':status==='YÜKLENDİ'?'TESLİM EDİLDİ':null;return `<div><b>${e(o.code)}</b><span>${e(find('customers',o.customerId)?.name)}</span><small>${e(o.origin)} → ${e(o.destination)} · ${o.weight} TON</small><strong>${money(o.amount,o.currency)}</strong><span>${badge(status)}</span>${nextDelivery?`<button class="cell-link" data-delivery-order="${e(o.id)}" data-delivery-status="${nextDelivery}" aria-label="${e(o.code)} ${nextDelivery}">${nextDelivery} OLARAK İŞARETLE ${icon('arrow')}</button>`:''}</div>`;}).join('');
  const panels={
    loads:`<div class="detail-orders">${loads}</div>`,
    costs:`${costs.length||t.cost>0?`<div class="tc-costs">${t.cost>0?`<div><b>SEFER GİDERİ / TAŞIYICI BEDELİ</b><small>SEFER AÇILIRKEN GİRİLDİ</small><strong>${money(t.cost,t.currency)}</strong></div>`:''}${costs.map(x=>`<div class="${x.rejected?'tc-red':x.pending?'tc-wait':''}"><b>${e(x.category)}${x.rejected?' · REDDEDİLDİ':x.pending?' · ONAY BEKLİYOR':''}</b><small>${dateLabel(x.date)}${x.notes?' · '+e(x.notes):''}</small><strong>${money(x.amount,x.currency)}</strong>${/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(x.receipt??'')?`<details><summary>FİŞİ GÖRÜNTÜLE</summary><img alt="FİŞ FOTOĞRAFI" src="${x.receipt}"></details>`:''}${x.pending?`<nav><button class="primary" data-decide-expense="${e(x.id)}" data-ok="1">ONAYLA</button><button class="secondary" data-decide-expense="${e(x.id)}" data-ok="">REDDET</button></nav>`:''}</div>`).join('')}</div>`:'<p class="section-note">BU SEFERE HENÜZ GİDER GİRİLMEDİ.</p>'}<button class="secondary tc-add" data-action="expense" data-trip="${e(t.id)}">${icon('plus')} GİDER EKLE</button>`,
    docs:documentLinks(t)+(globalThis.ntIzleme?`<section class="tc-track"><h3>MÜŞTERİ İZLEME BAĞLANTISI</h3><p class="section-note">MÜŞTERİ GİRİŞ YAPMADAN YALNIZCA SEFERİN DURUMUNU GÖRÜR. FİYAT, SÜRÜCÜ VE MESAJLAR GÖRÜNMEZ. 30 GÜN GEÇERLİDİR.</p><button class="primary" data-track="${e(t.id)}">BAĞLANTI OLUŞTUR</button><button class="secondary" data-untrack="${e(t.id)}">BAĞLANTILARI KAPAT</button><div id="tc-track-out" role="status"></div></section>`:''),
    chat:fieldPanel(t),
    info:`<div class="detail-grid">${[['İŞİ ALAN ŞUBE',t.owner],['YÜRÜTEN ŞUBE',t.executor],['TAŞIMA KAYNAĞI',carrierName(vehicle(t)?.carrierId)],['İÇ TAŞIMA BEDELİ',money(t.transfer,t.currency)]].map(([k,v])=>`<div><span class="eyebrow">${k}</span><strong>${e(v)}</strong></div>`).join('')}</div>`,
  };
  const count={loads:t.orderIds.length,costs:costs.filter(x=>!x.rejected).length+(t.cost>0?1:0)};const waiting=costs.filter(x=>x.pending).length;
  openDialog(`${dialogHeader('SEFER KARTI',e(t.code))}<div class="detail-route"><span>${e(t.origin)}</span> → <span>${e(t.destination)}</span></div>
  <p class="tc-meta">${dateLabel(t.date)} · ${e(vehicle(t)?.plate??'')} · ${e(find('drivers',t.driverId)?.name??'')}</p>
  <ol class="tc-steps" aria-label="SEFER DURUMU">${STATUSES.map((x,i)=>`<li class="${i<step?'done':i===step?'now':''}"${i===step?' aria-current="step"':''}>${x}</li>`).join('')}</ol>
  ${next?`<button class="primary tc-next" data-advance-trip="${e(t.id)}">${next} OLARAK İŞARETLE ${icon('arrow')}</button>`:'<p class="tc-done"><span class="status green"><i></i>SEFER TAMAMLANDI</span></p>'}
  <div class="tc-sum"><div><span>GELİR</span><b>${money(revenue,view.currency)}</b></div><div><span>GİDER</span><b>${money(cost,view.currency)}</b></div><div class="${profit<0?'neg':'pos'}"><span>KÂR</span><b>${money(profit,view.currency)}</b></div></div>
  <div class="tc-tabs" role="tablist">${TRIP_TABS.map(([k,l])=>`<button role="tab" id="tc-tab-${k}" aria-selected="${k===tripTab}" aria-controls="tc-panel-${k}" data-trip-tab="${k}">${l}${count[k]!==undefined?` · ${count[k]}`:''}${k==='costs'&&waiting?` · ${waiting} ONAY`:''}</button>`).join('')}</div>
  ${TRIP_TABS.map(([k])=>`<section class="tc-panel" role="tabpanel" id="tc-panel-${k}" aria-labelledby="tc-tab-${k}"${k===tripTab?'':' hidden'}>${panels[k]}</section>`).join('')}
  <div class="dialog-footer"><button class="secondary" data-action="close">KAPAT</button></div>`,'detail');
  dialog.dataset.trip=t.id;
  dialog.querySelector('button')?.focus({preventScroll:true});dialog.scrollTop=0;const thread=dialog.querySelector('.thread');if(thread)thread.scrollTop=thread.scrollHeight;
}
const cardLabels={customers:'MÜŞTERİ',carriers:'TAŞIYICI',vehicles:'ARAÇ',drivers:'SÜRÜCÜ',branches:'ŞUBE'};
function cardDialog(type,id='') {
  if(!cardLabels[type])return;
  const record=id?find(type,id):{};if(!record)return;
  const input=(name,{value=record[name]??'',kind='text',required=true,min='',max='',step=''}={})=>`<input name="${name}" type="${kind}" value="${e(value)}" ${required?'required':''} ${min!==''?`min="${min}"`:''} ${max!==''?`max="${max}"`:''} ${step?`step="${step}"`:''} ${kind==='text'?'maxlength="150"':''}>`;
  const source=()=>field('ARAÇ / SÜRÜCÜ KAYNAĞI',`<select name="carrierId">${options([['','ÖZMAL'],...data.carriers.filter(c=>!c.archived).map(c=>[c.id,c.name])],record.carrierId??'')}</select>`);
  let fields='';
  if(['customers','carriers','drivers','branches'].includes(type))fields+=field(type==='drivers'?'SÜRÜCÜ ADI':type==='branches'?'ŞUBE ADI':'FİRMA ADI',input('name'),true);
  if(['customers','carriers','branches'].includes(type))fields+=field('ŞEHİR',input('city'));
  if(type==='customers')fields+=field('TÜR',`<select name="kind">${options(['GÖNDERİCİ','ALICI','GÖNDERİCİ / ALICI'].map(x=>[x,x]),record.kind)}</select>`)+field('KAYITLI ADRESLER · HER SATIRA BİR ADRES',`<textarea name="addresses" rows="4" maxlength="8000" placeholder="ÖRNEK DEPO / ÖRNEK ADRES">${e((record.addresses??[]).join('\n'))}</textarea>`,true);
  if(type==='carriers')fields+=field('ÖDEME VADESİ',input('terms',{value:record.terms??'30 GÜN'}))+field('BANKA ADI',input('bank',{required:false}))+field('HESAP / IBAN',input('iban',{required:false}));
  if(type==='vehicles')fields+=field('ÇEKİCİ PLAKASI',input('plate'))+field('DORSE PLAKASI',input('trailer',{required:false}));
  if(['vehicles','drivers'].includes(type))fields+=field('BAĞLI ŞUBE',`<select name="branch">${branches(record.branch??(view.branch==='ALL'?branchNames(data,true)[0]:view.branch))}</select>`)+source();
  if(type==='vehicles')fields+=field('KAPASİTE / TON',input('capacity',{kind:'number',value:record.capacity??24,min:.01,max:1000,step:.01}))+field('MUAYENE BİTİŞİ',input('inspection',{kind:'date',value:record.inspection??isoToday()}))+field('SİGORTA BİTİŞİ',input('insurance',{kind:'date',value:record.insurance??record.inspection??isoToday()}))+field('SÜRÜCÜSÜ · SEFERDE KENDİLİĞİNDEN GELİR',`<select name="driverId"><option value="">SÜRÜCÜ BAĞLI DEĞİL</option>${options(data.drivers.filter(d=>!d.archived).map(d=>[d.id,`${d.name} · ${carrierName(d.carrierId)}`]),record.driverId??'')}</select>`);
  if(type==='drivers')fields+=field('EHLİYET SINIFI',`<select name="licence">${options(['CE','C','C1E','C1'].map(x=>[x,x]),record.licence??'CE')}</select>`)+field('EHLİYET BİTİŞİ',input('expiry',{kind:'date',value:record.expiry??isoToday()}))+field('SAĞLIK RAPORU BİTİŞİ',input('healthExpiry',{kind:'date',value:record.healthExpiry??record.expiry??isoToday()}));
  openDialog(`${dialogHeader('KART YÖNETİMİ',`${id?'DÜZENLE':'YENİ'} · ${cardLabels[type]}`)}<form id="card-form" data-card-type="${type}" data-record-id="${e(id)}"><div class="form-grid">${fields}<p class="wide section-note">YALNIZCA ÖRNEK BİLGİ GİRİN. GEÇMİŞ İŞLEMLER KORUNUR; SEFERDEKİ ARAÇ VE SÜRÜCÜNÜN KAYNAĞI DEĞİŞTİRİLEMEZ.</p></div>${formFooter('KARTI KAYDET')}</form>`,'card');kartSusle(dialog);
}
function archiveDialog(type,id) {
  const record=find(type,id);if(!record)return;
  openDialog(`${dialogHeader('KART YÖNETİMİ','KARTI ARŞİVLE')}<div class="settings-body"><b>${e(record.name??record.plate)}</b><p>KART KALICI SİLİNMEYECEK. GEÇMİŞ KAYITLARI KORUNACAK VE ARŞİV EKRANINDAN GERİ ALINABİLECEK.</p><p class="form-error" role="alert"></p></div><div class="dialog-footer"><button class="secondary" data-action="close">VAZGEÇ</button><button class="primary" data-confirm-archive="${e(id)}" data-card-type="${type}">ARŞİVLE</button></div>`,'archive');
}
function companyDialog() {
  openDialog(`${dialogHeader('AYRI ÖRNEK KAYITLAR','ÖRNEK FİRMA SEÇ')}<div class="settings-body"><p>BU SEÇİM YALNIZCA YEREL ÖRNEKLER ARASINDA GEÇİŞ YAPAR. GERÇEK FİRMA GİRİŞİ VE YETKİ KONTROLÜ HENÜZ YOKTUR.</p><div class="company-choices">${Object.entries(COMPANIES).map(([id,label])=>`<button class="secondary ${companyId===id?'chosen-company':''}" data-switch-company="${id}">${icon('layers')} ${label} ${companyId===id?' · SEÇİLİ':''}</button>`).join('')}</div></div><div class="dialog-footer"><button class="secondary" data-action="close">KAPAT</button></div>`,'company');
}
function expenseDialog(tripId='') {
  const trips=scopeTrips(data,view.branch,'ALL');if(!trips.length){toast('ÖNCE BİR SEFER PLANLAYIN.');return;}
  openDialog(`${dialogHeader('MALİYET TAKİBİ','SEFER GİDERİ EKLE')}<form id="expense-form"><div class="form-grid">${field('SEFER',`<select name="tripId">${options(trips.map(t=>[t.id,`${t.code} · ${t.origin} → ${t.destination}`]),tripId)}</select>`,true)}${field('GİDER TÜRÜ',`<select name="category">${options(EXPENSE_TYPES.map(x=>[x,x]))}</select>`)}${field('İŞLEM TARİHİ',`<input type="date" name="date" value="${isoToday()}" required>`)}${fuelOnly(field('YAKIT ALINAN YER',`<select name="fuelPlace">${fuelOptions()}</select>`,true))}${fuelOnly(field('LİTRE','<input type="number" name="fuelLitres" min="0" max="100000" step="0.01">'))}${fuelOnly(field('LİTRE FİYATI','<input type="number" name="fuelUnit" min="0" max="100000" step="0.001">'))}${fuelOnly('<p class="wide section-note" id="fuel-hint" aria-live="polite"></p>')}${field('TUTAR','<input type="number" name="amount" min="0.01" max="999999999" step="0.01" required>')}${field('PARA BİRİMİ',`<select name="currency">${currencies(view.currency)}</select>`)}${field('1 EUR / TL',`<input name="EUR" type="number" min="0.0001" step="0.0001" value="${sampleRates.EUR}" required>`)}${field('1 USD / TL',`<input name="USD" type="number" min="0.0001" step="0.0001" value="${sampleRates.USD}" required>`)}${field('AÇIKLAMA','<textarea name="notes" maxlength="500" rows="2"></textarea>',true)}<p class="wide section-note">GİDER TAŞIMAYI YÜRÜTEN ŞUBEYE YAZILIR. TAHSİLAT VE ÖDEMELER KÂRI İKİNCİ KEZ ETKİLEMEZ. KURLAR ÖRNEKTİR.</p></div>${formFooter('GİDERİ KAYDET')}</form>`,'expense');
  if(tripId)dialog.dataset.back=tripId;
  fuelSync(dialog.querySelector('#expense-form'));
}
const fuelOnly=html=>html.replace(/class="/,'class="fuel-only ');
const fuelPrice=y=>`${new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:3}).format(y.fiyat)} ${y.para==='TRY'?'TL':y.para}`;
function fuelOptions(){
  const l=yakitYerleri(data);
  const g=(label,tur)=>`<optgroup label="${label}">${l.filter(y=>y.tur===tur).map(y=>`<option value="${e(y.id)}">${e(y.ad)} · ${y.fiyat===null?'FİYAT GİRİN':fuelPrice(y)}</option>`).join('')}</optgroup>`;
  return `<option value="">YER SEÇMEDEN TUTAR GİR</option>${g('SINIR KAPILARI','SINIR KAPISI')}${g('ŞEHİRLER','ŞEHİR')}${g('ÜLKELER','ÜLKE')}`;
}
function fuelSync(form,from=''){
  const on=form.elements.category.value==='YAKIT';
  form.querySelectorAll('.fuel-only').forEach(x=>x.hidden=!on);
  if(!on)return;
  const y=yakitYerleri(data).find(y=>y.id===form.elements.fuelPlace.value);
  if(from==='fuelPlace'&&y){form.elements.fuelUnit.value=y.fiyat??'';form.elements.currency.value=y.para;}
  const t=yakitTutar(form.elements.fuelUnit.value,form.elements.fuelLitres.value);
  if(t&&from!=='amount')form.elements.amount.value=t.amount;
  form.querySelector('#fuel-hint').textContent=!y?'YER SEÇİNCE LİTRE FİYATI KENDİLİĞİNDEN GELİR; LİTREYİ YAZINCA TUTAR HESAPLANIR.':y.fiyat===null?'BU YERİN FİYAT KAYNAĞI YOK. LİTRE FİYATINI YAZIN; SONRAKİ GİDERLER İÇİN SAKLANIR.':`${y.elle?'ELLE GİRİLEN FİYAT':'KENDİLİĞİNDEN GELEN FİYAT'}${y.tarih?' · '+dateLabel(y.tarih):''} · DEĞİŞTİREBİLİRSİNİZ.`;
}
function fuelDialog(){
  const l=yakitYerleri(data);
  const row=y=>`<div class="fuel-row" data-ad="${e(y.ad)}"><b>${e(y.ad)}</b>${y.elle?`<input type="number" name="p:${e(y.id)}" min="0" max="100000" step="0.001" value="${y.fiyat??''}" placeholder="FİYAT" aria-label="${e(y.ad)} LİTRE FİYATI"><select name="c:${e(y.id)}" aria-label="${e(y.ad)} PARA BİRİMİ">${currencies(y.para)}</select>`:`<strong>${fuelPrice(y)}</strong>`}<small>${y.elle?(y.tarih?'ELLE · '+dateLabel(y.tarih):'ELLE GİRİLİR'):y.tarih?dateLabel(y.tarih):''}</small></div>`;
  const grup=(baslik,tur)=>{const rows=l.filter(y=>y.tur===tur);return `<h3 class="detail-subtitle">${baslik} · ${rows.length}</h3><div class="fuel-list">${rows.map(row).join('')}</div>`;};
  openDialog(`${dialogHeader('MOTORİN · LİTRE FİYATI','YAKIT FİYATLARI')}<form id="fuel-form"><label class="search-field">${icon('search')}<input id="fuel-search" type="search" placeholder="ŞEHİR, KAPI VEYA ÜLKE ARA" aria-label="ŞEHİR, KAPI VEYA ÜLKE ARA"></label>${l.some(y=>!y.elle)?'':'<p class="form-error">FİYATLAR ŞU AN ALINAMADI. ELLE GİRİLEN FİYATLAR KULLANILIR.</p>'}${grup('SINIR KAPILARI','SINIR KAPISI')}${grup('ŞEHİRLER','ŞEHİR')}${grup('ÜLKELER','ÜLKE')}<p class="section-note">KAPI FİYATLARI UND, ŞEHİR FİYATLARI DAĞITICI LİSTESİ, ÜLKE FİYATLARI AB HAFTALIK BÜLTENİNDEN ALINIR. POMPADAKİ GERÇEK FİYAT FARKLI OLABİLİR.</p>${formFooter('ELLE FİYATLARI KAYDET')}</form>`,'fuel');
}
function paymentDialog(side='customer',reference='') {
  const isCustomer=side==='customer';
  const unpaid=reference?(isCustomer?data.orders:data.trips).filter(x=>x.id===reference):isCustomer?currentOrders().filter(o=>o.paid<o.amount):scopeTrips(data,view.branch,'ALL').filter(t=>vehicle(t)?.carrierId&&t.cost>(t.paid??0));
  if(!unpaid.length){toast('BU SEÇİMDE AÇIK BAKİYE YOK.');return;}
  const label=isCustomer?'TAHSİLAT':'ÖDEME';
  openDialog(`${dialogHeader(isCustomer?'MÜŞTERİ HESABI':'TAŞIYICI HESABI',`${label} KAYDET`)}<form id="payment-form" data-side="${side}"><div class="form-grid">${field(isCustomer?'SİPARİŞ':'TAŞIYICI SEFERİ',`<select name="referenceId">${options(unpaid.map(o=>[o.id,`${o.code} · KALAN ${money((isCustomer?o.amount:o.cost)-(o.paid??0),o.currency)}`]))}</select>`,true)}${field(`${label} TUTARI`,'<input name="amount" type="number" min="0.01" step="0.01" required>')}${field('İŞLEM TARİHİ',`<input name="date" type="date" value="${isoToday()}" required>`)}${field('ÖDEME YÖNTEMİ',`<select name="method">${options(['BANKA','NAKİT','DİĞER'].map(x=>[x,x]))}</select>`,true)}<p class="wide section-note">BAĞLI KAYDIN KENDİ PARA BİRİMİNDE GİRİN. BU İŞLEM BANKAYA BAĞLANMAZ; YALNIZCA YEREL KAYITTIR.</p></div>${formFooter(isCustomer?'TAHSİLATI KAYDET':'ÖDEMEYİ KAYDET')}</form>`,'payment');
}

function exportRecords() {
  let rows, filename;
  if(['overview','trips'].includes(view.page)){rows=[['SEFER','BAŞLANGIÇ','TESLİM','ARAÇ','İŞİ ALAN ŞUBE','YÜRÜTEN ŞUBE','DURUM'],...currentTrips().map(t=>[t.code,t.origin,t.destination,vehicle(t)?.plate,t.owner,t.executor,t.status])];filename='SEFERLER';}
  else if(['reports','branches'].includes(view.page)){rows=[['ŞUBE','GELİR','GİDER','KÂR','PARA BİRİMİ','KUR TÜRÜ','KUR TARİHİ'],...(view.branch==='ALL'?branchNames(data):[view.branch]).map(b=>{const t=totals(data,{branch:b,currency:view.currency,period:view.period,rates:rates()});return [b,t.revenue,t.cost,t.profit,view.currency,view.rateMode,view.rateMode==='report'?view.rateDate:'İŞLEM TARİHİ'];})];filename='SUBE_RAPORU';}
  else if(['orders','finance'].includes(view.page)){rows=[['SİPARİŞ','MÜŞTERİ','ŞUBE','BAŞLANGIÇ','TESLİM','TUTAR','PARA BİRİMİ','TAHSİL EDİLEN','VADE'],...currentOrders().map(o=>[o.code,find('customers',o.customerId)?.name,o.branch,o.origin,o.destination,o.amount,o.currency,o.paid,o.due])];filename='SIPARISLER';}
  else {const key={fleet:'vehicles',drivers:'drivers',carriers:'carriers',customers:'customers'}[view.page];const records=data[key].filter(r=>Boolean(r.archived)===view.archived&&(view.branch==='ALL'||!r.branch||r.branch===view.branch)&&upper(Object.values(r).join(' ')).includes(upper(view.search)));rows=key==='vehicles'?[['PLAKA','DORSE','ŞUBE','KAYNAK','KAPASİTE TON','MUAYENE'],...records.map(r=>[r.plate,r.trailer,r.branch,carrierName(r.carrierId),r.capacity,r.inspection])]:key==='drivers'?[['SÜRÜCÜ','ŞUBE','KAYNAK','EHLİYET','BELGE BİTİŞİ'],...records.map(r=>[r.name,r.branch,carrierName(r.carrierId),r.licence,r.expiry])]:key==='carriers'?[['TAŞIYICI','ŞEHİR','VADE','BANKA','HESAP'],...records.map(r=>[r.name,r.city,r.terms,r.bank,r.iban])]:[['MÜŞTERİ','ŞEHİR','TÜR'],...records.map(r=>[r.name,r.city,r.kind])];filename=upper(key);}
  const blob=new Blob([csv(rows)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${filename}_${isoToday()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('EXCEL İLE AÇILABİLEN CSV DOSYASI İNDİRİLDİ.');
}
document.addEventListener('click',event=>{
  const el=event.target.closest('button,a');if(!el)return;
  if(dialog.open && dialog.dataset.kind==='navigation' && el.matches('a[href^="#"]')) {
    event.preventDefault(); const target = el.getAttribute('href'); dialogReturnFocus = null; dialog.close();
    if(location.hash===target) focusHeading(); else location.hash=target;
    return;
  }
  if(el.classList.contains('skip')){event.preventDefault();document.querySelector('main').setAttribute('tabindex','-1');document.querySelector('main').focus();return;}
  if(el.dataset.acOpen){view.ac={pane:el.dataset.acOpen,scope:'ALL',range:'ALL',group:'vehicles',period:'ALL',currency:view.currency,order:el.dataset.fileOrder};dialog.close();}
  if(el.dataset.currency){view.currency=el.dataset.currency;render();}
  if(el.dataset.tripFilter){view.filter=el.dataset.tripFilter;render();}
  if(el.dataset.zoom){view.zoom=Math.min(1.7,Math.max(1,view.zoom+Number(el.dataset.zoom)*.2));render();}
  if(el.dataset.selectTrip){view.selected=el.dataset.selectTrip;render();}
  if(el.dataset.detailTrip)detailTrip(el.dataset.detailTrip);
  if(el.dataset.editOrder)orderDialog(el.dataset.editOrder);
  if(el.dataset.deliveryOrder){try{const next=structuredClone(data);setDelivery(next,el.dataset.deliveryOrder,el.dataset.deliveryStatus);const trip=next.trips.find(t=>t.orderIds.includes(el.dataset.deliveryOrder));if(save(next,'YÜK DURUMU GÜNCELLENDİ.'))detailTrip(trip.id);}catch(err){toast(err.message);}}
  if(el.dataset.newCard)cardDialog(el.dataset.newCard);
  if(el.dataset.editCard)cardDialog(el.dataset.cardType,el.dataset.editCard);
  if(el.dataset.archiveCard)archiveDialog(el.dataset.cardType,el.dataset.archiveCard);
  if(el.dataset.confirmArchive||el.dataset.restoreCard){
    try{const next=structuredClone(data);const archived=Boolean(el.dataset.confirmArchive);const card=archiveCard(next,el.dataset.cardType,el.dataset.confirmArchive??el.dataset.restoreCard,archived);next.activity.unshift({at:new Date().toISOString(),text:`${cardLabels[el.dataset.cardType]} · ${archived?'ARŞİVLENDİ':'GERİ ALINDI'}`});save(next,archived?'KART ARŞİVLENDİ. GEÇMİŞİ KORUNDU.':'KART GERİ ALINDI.');}
    catch(err){const message=dialog.open?dialog.querySelector('.form-error'):null;if(message)message.textContent=err.message;else toast(err.message);}
  }
  if(el.dataset.switchCompany&&Object.hasOwn(COMPANIES,el.dataset.switchCompany)){
    try{localStorage.setItem('nakliye.preview.company',el.dataset.switchCompany);companyId=el.dataset.switchCompany;storageWarning='';data=load();view.branch='ALL';view.search='';view.archived=false;view.selected='t1';view.ac=null;dialog.close();render();toast(`${COMPANIES[companyId]} AÇILDI. KAYITLAR AYRI TUTULUR.`);}catch{toast('FİRMA SEÇİMİ KAYDEDİLEMEDİ.');}
  }
  if(el.dataset.branchLink)view.branch=el.dataset.branchLink;
  if(el.dataset.tripTab){tripTab=el.dataset.tripTab;for(const b of dialog.querySelectorAll('[data-trip-tab]'))b.setAttribute('aria-selected',String(b===el));for(const x of dialog.querySelectorAll('.tc-panel'))x.hidden=x.id!=='tc-panel-'+tripTab;const thread=dialog.querySelector('.thread');if(thread)thread.scrollTop=thread.scrollHeight;return;}
  if(el.dataset.track||el.dataset.untrack){
    const out=dialog.querySelector('#tc-track-out'),id=el.dataset.track||el.dataset.untrack,t=find('trips',id);
    el.disabled=true;out.textContent='BEKLEYİN…';
    (el.dataset.track?globalThis.ntIzleme.olustur(id).then(adres=>{
      const mesaj=`${t.code} · ${t.origin} → ${t.destination} SEFERİNİZİN DURUMUNU BURADAN İZLEYEBİLİRSİNİZ: ${adres}`;
      out.innerHTML=`<input readonly aria-label="İZLEME BAĞLANTISI" value="${e(adres)}"><div><button class="secondary" data-copy-track>KOPYALA</button><a class="secondary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(mesaj)}">WHATSAPP İLE GÖNDER</a></div>`;
      out.querySelector('input').select();
    }):globalThis.ntIzleme.kapat(id).then(n=>{out.textContent=n?`${n} BAĞLANTI KAPATILDI.`:'AÇIK BAĞLANTI YOK.'}))
      .catch(()=>{out.textContent='İŞLEM YAPILAMADI. SEFERİN BULUTA KAYDEDİLDİĞİNİ VE BAĞLANTINIZI KONTROL EDİN.'}).finally(()=>{el.disabled=false});
    return;
  }
  if(el.dataset.copyTrack!==undefined){const i=dialog.querySelector('#tc-track-out input');navigator.clipboard?.writeText(i.value).then(()=>toast('BAĞLANTI KOPYALANDI.'),()=>{i.select();toast('BAĞLANTIYI SEÇTİM; KOPYALAYIN.')});return;}
  if(el.dataset.decideExpense){try{const next=structuredClone(data);const x=decideExpense(next,el.dataset.decideExpense,Boolean(el.dataset.ok));if(save(next,x.rejected?'GİDER REDDEDİLDİ; HESAPTAN DÜŞTÜ.':'GİDER ONAYLANDI.'))detailTrip(x.tripId,'costs');}catch(err){toast(err.message);}return;}
  if(el.dataset.advanceTrip){try{const next=structuredClone(data);const t=next.trips.find(t=>t.id===el.dataset.advanceTrip);setStatus(next,t.id,STATUSES[STATUSES.indexOf(t.status)+1]);const kart=dialog.open&&dialog.dataset.kind==='detail';if(save(next,'SEFER DURUMU GÜNCELLENDİ.')&&kart)detailTrip(t.id);}catch(err){toast(err.message);}}
  const action=el.dataset.action;
  if(action==='new-order')orderDialog();
  if(action==='new-trip')quickDialog();
  if(action==='add-load'){dialog.querySelector('#qs-loads').insertAdjacentHTML('beforeend',quickLoad(true));quickSum();dialog.querySelector('#qs-loads .qs-load:last-child select').focus();}
  if(action==='remove-load'){el.closest('.qs-load').remove();quickSum();}
  if(action==='navigation')navigationDialog();
  if(action==='plan-trip')tripDialog();
  if(action==='close')dialog.close();
  if(action==='payment')paymentDialog();
  if(action==='carrier-payment')paymentDialog('carrier');
  if(action==='expense')expenseDialog(el.dataset.trip);
  if(action==='fuel-prices')fuelDialog();
  if(action==='company')companyDialog();
  if(action==='toggle-archive'){view.archived=!view.archived;render();}
  if(action==='backup'){
    const text=storageWarning?localStorage.getItem(storageKey()):JSON.stringify(data,null,2);
    const url=URL.createObjectURL(new Blob([text??''],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`NAKLIYE_${companyId}_${isoToday()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('YEREL YEDEK İNDİRİLDİ. MEVCUT KAYITLAR DEĞİŞMEDİ.');
  }
  if(action==='new-customer')cardDialog('customers');
  if(action==='print')window.print();
  if(action==='export')exportRecords();
  if(action==='attention')openDialog(`${dialogHeader('OPERASYON ÖZETİ','ÖNCELİKLİ İŞLER')}<div class="settings-body">${attentionRows()}</div><div class="dialog-footer"><button class="secondary" data-action="close">KAPAT</button></div>`,'attention');

});
document.addEventListener('change',event=>{
  const key=event.target.dataset.filter;if(key){view[key]=event.target.value;if(key==='branch'&&view.ac)view.ac={...view.ac,order:null,trip:null,period:'ALL'};render();}
  if(event.target.form?.id==='expense-form'&&['category','fuelPlace'].includes(event.target.name))fuelSync(event.target.form,event.target.name);
  if(event.target.name==='customerId'&&event.target.closest('.qs-load')){const s=sonIs(data,event.target.value),row=event.target.closest('.qs-load');if(s)for(const [k,v] of Object.entries(s))row.querySelector(`[name="${k}"]`).value=v;quickSum();}
  if(event.target.name==='vehicleId' && dialog.dataset.kind==='trip'){const carrier=find('vehicles',event.target.value)?.carrierId;const select=dialog.querySelector('[name="driverId"]');select.innerHTML='<option value="">MÜSAİT SÜRÜCÜ SEÇİN</option>'+options(availableDrivers(data).filter(d=>d.carrierId===carrier).map(d=>[d.id,d.name]));const usual=find('vehicles',event.target.value)?.driverId;if(usual&&[...select.options].some(o=>o.value===usual))select.value=usual;}
});
let searchTimer;
document.addEventListener('input',event=>{if(event.target.closest?.('#quick-form'))quickSum();if(event.target.form?.id==='expense-form'&&['fuelLitres','fuelUnit','amount'].includes(event.target.name))fuelSync(event.target.form,event.target.name);if(event.target.id==='fuel-search'){const q=upper(event.target.value).trim();for(const r of dialog.querySelectorAll('.fuel-row'))r.hidden=!r.dataset.ad.includes(q);}if(event.target.id==='search'){const value=event.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{view.search=value;render();},220);}});
document.addEventListener('submit',event=>{
  if(!event.target.closest('#editor'))return;event.preventDefault();const f=new FormData(event.target);const str=name=>upper(f.get(name)).trim();const num=name=>Number(f.get(name));const next=structuredClone(data);const fx={TRY:1,EUR:num('EUR'),USD:num('USD')};
  try {
    if(event.target.id==='dispatch-chat'){
      const id=event.target.dataset.trip;
      sendMessage(next,next.trips.find(t=>t.id===id),'MERKEZ',str('body'));
      if(save(next,'MESAJ SÜRÜCÜ EKRANINA AKTARILDI.')){detailTrip(id);dialog.querySelector('#dispatch-chat input').focus();}
      return;
    }
    if(event.target.id==='fuel-form'){
      let n=0;
      for(const y of yakitYerleri(data).filter(y=>y.elle)){
        const price=f.get('p:'+y.id),currency=f.get('c:'+y.id);
        if((price===''?null:Number(price))===y.fiyat&&currency===y.para)continue;
        yakitElle(next,y.id,price,currency,isoToday());n++;
      }
      save(next,n?'YAKIT FİYATLARI KAYDEDİLDİ.':'DEĞİŞİKLİK YOK.');
      return;
    }
    if(event.target.id==='quick-form'){
      const form=event.target,rows=[...form.querySelectorAll('.qs-load')];
      const loads=rows.map(r=>Object.fromEntries(['customerId','origin','destination','weight','type','amount','currency'].map(k=>[k,r.querySelector(`[name="${k}"]`).value])));
      const r=hizliSefer(next,{loads,vehicleId:f.get('vehicleId'),driverId:f.get('driverId'),date:f.get('date'),cost:f.get('cost'),costCurrency:f.get('costCurrency'),rates:fx,branch:f.get('branch'),executor:f.get('executor'),transfer:f.get('transfer'),paid:f.get('paid'),due:f.get('due'),payDue:f.get('payDue'),notes:f.get('notes'),international:f.get('international')===''?undefined:f.get('international')==='true'});
      if(save(next,'SEFER AÇILDI.'))afterTrip(r.trip.id);
      return;
    }
    if(event.target.id==='order-form'){
      const id=event.target.dataset.recordId;const existing=id?find('orders',id):null;
      if(existing&&(num('paid')!==existing.paid||(existing.paid>0&&str('currency')!==existing.currency)))throw Error('TAHSİLATI BURADAN DEĞİŞTİREMEZSİNİZ. FİNANS BÖLÜMÜNÜ KULLANIN.');
      if(id&&data.trips.some(t=>t.orderIds.includes(id)))throw Error('SEFERE BAĞLI SİPARİŞ DÜZENLENEMEZ.');
      const o={id:id||crypto.randomUUID(),code:existing?.code??`SP-${Math.max(2000,...data.orders.map(o=>Number(o.code.split('-')[1])))+1}`,customerId:f.get('customerId'),branch:str('branch'),origin:str('origin'),destination:str('destination'),type:str('type'),weight:num('weight'),amount:num('amount'),currency:str('currency'),paid:num('paid'),date:f.get('date'),due:f.get('due'),rates:fx,notes:str('notes')};
      validateOrder(o,data);if(event.target.dataset.quote)linkOrder(next,event.target.dataset.quote,o);if(existing)next.orders[next.orders.findIndex(x=>x.id===id)]=o;else next.orders.push(o);
      next.activity.unshift({at:new Date().toISOString(),text:`${o.code} · SİPARİŞ ${existing?'DÜZENLENDİ':'EKLENDİ'}`});save(next,'SİPARİŞ KAYDEDİLDİ. SEFER PLANLAMAYA HAZIR.');
    }
    if(event.target.id==='trip-form'){const ids=f.getAll('orderIds');const owner=find('orders',ids[0])?.branch;const t={id:crypto.randomUUID(),code:`SF-${Math.max(1047,...data.trips.map(t=>Number(t.code.split('-')[1])))+1}`,orderIds:ids,owner,executor:str('executor'),origin:str('origin'),destination:str('destination'),vehicleId:f.get('vehicleId'),driverId:f.get('driverId'),international:f.get('international')==='true',status:'PLANLANDI',cost:num('cost'),transfer:num('transfer'),currency:str('currency'),rates:fx,date:f.get('date')};validateTrip(t,data);if(f.get('payDue')&&vehicle(t)?.carrierId)t.payDue=f.get('payDue');if(t.owner===t.executor)t.transfer=0;next.trips.push(t);next.activity.unshift({at:new Date().toISOString(),text:`${t.code} · SEFER PLANLANDI`});save(next,'SEFER PLANLANDI.');}
    if(event.target.id==='payment-form'){
      const p=recordPayment(next,{side:event.target.dataset.side,referenceId:f.get('referenceId'),amount:num('amount'),date:f.get('date'),method:str('method')});
      next.activity.unshift({at:new Date().toISOString(),text:`${p.side==='customer'?'MÜŞTERİ TAHSİLATI':'TAŞIYICI ÖDEMESİ'} · ${money(p.amount,p.currency)}`});save(next,'HESAP HAREKETİ KAYDEDİLDİ.');
    }
    if(event.target.id==='card-form'){
      const type=event.target.dataset.cardType,id=event.target.dataset.recordId,again=event.target.dataset.again==='1';
      const oldName=id?find(type,id)?.name:null;const input=Object.fromEntries(f);
      if(type==='vehicles')input.capacity=Number(input.capacity);
      if(type==='customers')input.addresses=String(f.get('addresses')??'').split('\n');
      const card=upsertCard(next,type,id,input);
      next.activity.unshift({at:new Date().toISOString(),text:`${cardLabels[type]} KARTI · ${id?'DÜZENLENDİ':'EKLENDİ'}`});
      const ok=save(next,'KART KAYDEDİLDİ.');if(ok&&type==='branches'&&view.branch===oldName){view.branch=card.name;render();}if(ok&&again&&!id)cardDialog(type);
    }
    if(event.target.id==='expense-form'){
      const y=str('category')==='YAKIT'&&f.get('fuelPlace')?yakitYerleri(data).find(y=>y.id===f.get('fuelPlace')):null;
      const fuel=y&&num('fuelLitres')>0&&num('fuelUnit')>0?{place:y.id,litres:num('fuelLitres'),unit:num('fuelUnit')}:null;
      if(fuel&&y.elle)yakitElle(next,y.id,fuel.unit,str('currency'),f.get('date'));
      const expense=addExpense(next,{tripId:f.get('tripId'),category:str('category'),amount:num('amount'),currency:str('currency'),date:f.get('date'),rates:fx,notes:fuel?[upper(yakitNot(y,fuel.litres,fuel.unit,str('currency'))),str('notes')].filter(Boolean).join(' · '):str('notes'),...(fuel?{fuel}:{})});
      next.activity.unshift({at:new Date().toISOString(),text:`${expense.category} · ${money(expense.amount,expense.currency)} GİDER`});{const back=dialog.dataset.back;if(save(next,'GİDER KAYDEDİLDİ; SEFER VE ŞUBE HESABI GÜNCELLENDİ.')&&back)detailTrip(back,'costs');}
    }
  } catch(err){dialog.querySelector('.form-error').textContent=upper(err.message);}
});
window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);view.page=izinli(id,globalThis.ntYetki)?id:'overview';view.search='';view.filter='ALL';view.archived=false;clearTimeout(searchTimer);dialogReturnFocus=null;dialog.close();render();focusHeading();window.scrollTo({top:0});});
view.page=izinli(location.hash.slice(1),globalThis.ntYetki)?location.hash.slice(1):'overview';
render();
