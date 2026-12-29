export const CURRENCIES = ['TRY', 'EUR', 'USD'];
export const STATUSES = ['PLANLANDI', 'YÜKLENİYOR', 'YOLDA', 'TESLİM EDİLDİ'];
export const BRANCHES = ['İSTANBUL', 'ANKARA', 'İZMİR', 'MERSİN'];
export const branchNames = (data, activeOnly = false) => data.branches ? data.branches.filter(b=>!activeOnly||!b.archived).map(b=>b.name) : BRANCHES;
export const upper = value => String(value ?? '').toLocaleUpperCase('tr-TR');
export const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (amount, currency = 'TRY') => new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
export const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const sampleRates = { TRY: 1, EUR: 45, USD: 42 };
export const isDate = date => typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date)) && new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date;
export const reportRateSets = [
  { date: '2026-12-01', rates: { TRY: 1, EUR: 45, USD: 42 } },
  { date: '2026-12-15', rates: { TRY: 1, EUR: 46, USD: 43 } },
  { date: '2026-12-27', rates: { TRY: 1, EUR: 47, USD: 44 } },
];
export function convert(amount, currency, target, rates) {
  if (!CURRENCIES.includes(currency) || !CURRENCIES.includes(target) || !rates[currency] || !rates[target]) throw new Error('GEÇERSİZ PARA BİRİMİ VEYA KUR');
  return amount * rates[currency] / rates[target];
}
export function scopeTrips(data, branch = 'ALL', period = 'ALL') {
  return data.trips.filter(t => (branch === 'ALL' || t.owner === branch || t.executor === branch) && (period === 'ALL' || t.date.startsWith(period)));
}
export function tripRevenue(data, trip, target = 'TRY', rates = null) {
  return trip.orderIds.reduce((sum,id) => { const o = data.orders.find(x => x.id === id); return sum + (o ? convert(o.amount,o.currency,target,rates ?? o.rates) : 0); },0);
}
export function totals(data, { branch = 'ALL', currency = 'TRY', period = 'ALL', rates = null } = {}) {
  let revenue = 0, cost = 0, receivable = 0;
  // Customer revenue belongs to the originating branch, including unplanned orders.
  for (const o of data.orders) {
    if ((branch !== 'ALL' && o.branch !== branch) || (period !== 'ALL' && !o.date.startsWith(period))) continue;
    revenue += convert(o.amount,o.currency,currency,rates ?? o.rates);
    receivable += convert(o.amount-o.paid,o.currency,currency,rates ?? o.rates);
  }
  for (const t of scopeTrips(data,branch,period)) {
    if (branch === 'ALL' || t.executor === branch) cost += convert(t.cost,t.currency,currency,rates ?? t.rates);
    if (branch !== 'ALL' && t.owner !== t.executor) {
      const transfer = convert(t.transfer,t.currency,currency,rates ?? t.rates);
      if (t.owner === branch) cost += transfer;
      if (t.executor === branch) revenue += transfer;
    }
  }
  for (const expense of data.expenses ?? []) {
    if (expense.rejected || (branch !== 'ALL' && expense.branch !== branch) || (period !== 'ALL' && !expense.date.startsWith(period))) continue;
    cost += convert(expense.amount, expense.currency, currency, rates ?? expense.rates);
  }
  return { revenue: round(revenue), cost: round(cost), profit: round(revenue-cost), receivable: round(receivable) };
}
export function availableVehicles(data) {
  const busy = new Set(data.trips.filter(t => t.status !== 'TESLİM EDİLDİ').map(t => t.vehicleId));
  return data.vehicles.filter(v => !busy.has(v.id) && !v.archived && branchNames(data,true).includes(v.branch) && (!v.carrierId || data.carriers.some(c=>c.id===v.carrierId&&!c.archived)));
}
export function availableDrivers(data) {
  const busy = new Set(data.trips.filter(t => t.status !== 'TESLİM EDİLDİ').map(t => t.driverId));
  return data.drivers.filter(v => !busy.has(v.id) && !v.archived && branchNames(data,true).includes(v.branch) && (!v.carrierId || data.carriers.some(c=>c.id===v.carrierId&&!c.archived)));
}
export function validateOrder(order, data) {
  if (!data.customers.some(c => c.id === order.customerId && !c.archived)) throw new Error('AKTİF MÜŞTERİ SEÇİN.');
  if (!branchNames(data,true).includes(order.branch) || !order.origin?.trim() || !order.destination?.trim()) throw new Error('ŞUBE VE GÜZERGÂHI TAMAMLAYIN.');
  if (!Number.isFinite(order.amount) || order.amount <= 0 || !Number.isFinite(order.paid) || order.paid < 0 || order.paid > order.amount) throw new Error('TUTARLARI KONTROL EDİN.');
  if (!CURRENCIES.includes(order.currency) || !isDate(order.date) || !isDate(order.due) || order.due < order.date || !['KOMPLE','PARSİYEL'].includes(order.type)) throw new Error('PARA BİRİMİ, YÜK TÜRÜ VE VADEYİ KONTROL EDİN.');
  if (!Number.isFinite(order.weight) || order.weight <= 0) throw new Error('YÜK AĞIRLIĞI SIFIRDAN BÜYÜK OLMALI.');
  for (const c of CURRENCIES) if (!Number.isFinite(order.rates?.[c]) || order.rates[c] <= 0) throw new Error('KURLAR SIFIRDAN BÜYÜK OLMALI.');
}
export function validateTrip(trip, data) {
  if (!trip.orderIds.length || new Set(trip.orderIds).size !== trip.orderIds.length) throw new Error('EN AZ BİR SİPARİŞ SEÇİN.');
  const selected = trip.orderIds.map(id => data.orders.find(o => o.id === id));
  if (selected.some(o => !o) || selected.some(o => o.branch !== trip.owner)) throw new Error('AYNI İŞİ ALAN ŞUBEYE AİT SİPARİŞLERİ SEÇİN.');
  if (data.trips.some(t => t.orderIds.some(id => trip.orderIds.includes(id)))) throw new Error('SİPARİŞ ZATEN BİR SEFERE ATANMIŞ.');
  if (selected.length > 1 && selected.some(o => o.type === 'KOMPLE')) throw new Error('KOMPLE YÜK BAŞKA SİPARİŞLE BİRLEŞTİRİLEMEZ.');
  const vehicle = availableVehicles(data).find(v => v.id === trip.vehicleId);
  const driver = availableDrivers(data).find(d => d.id === trip.driverId);
  if (!vehicle || !driver) throw new Error('MÜSAİT ARAÇ VE SÜRÜCÜ SEÇİN.');
  if (vehicle.carrierId !== driver.carrierId) throw new Error('ARAÇ VE SÜRÜCÜ AYNI KAYNAKTAN OLMALI.');
  if (selected.reduce((s,o) => s+o.weight,0) > vehicle.capacity) throw new Error('TOPLAM YÜK ARAÇ KAPASİTESİNİ AŞIYOR.');
  if (!branchNames(data,true).includes(trip.executor) || !CURRENCIES.includes(trip.currency)) throw new Error('YÜRÜTEN ŞUBE VE PARA BİRİMİ SEÇİN.');
  if (!Number.isFinite(trip.cost) || trip.cost < 0 || !Number.isFinite(trip.transfer) || trip.transfer < 0) throw new Error('GİDER VE İÇ TAŞIMA BEDELİNİ KONTROL EDİN.');
  if (trip.owner !== trip.executor && trip.transfer <= 0) throw new Error('ŞUBELER ARASI İÇ TAŞIMA BEDELİ GİRİN.');
  if (!trip.origin || !trip.destination || !isDate(trip.date)) throw new Error('GÜZERGÂH VE TARİH GİRİN.');
  for (const c of CURRENCIES) if (!Number.isFinite(trip.rates?.[c]) || trip.rates[c] <= 0) throw new Error('KURLARI KONTROL EDİN.');
}
export function setStatus(data, id, status) {
  const trip = data.trips.find(t => t.id === id);
  if (!trip || !STATUSES.includes(status)) throw new Error('GEÇERSİZ SEFER DURUMU.');
  if (STATUSES.indexOf(status) !== STATUSES.indexOf(trip.status)+1) throw new Error('DURUMLAR SIRAYLA İLERLETİLİR.');
  if(status==='TESLİM EDİLDİ'){
    if(trip.orderIds.length>1 && trip.orderIds.some(id=>data.orders.find(o=>o.id===id)?.delivery!=='TESLİM EDİLDİ'))throw new Error('ÖNCE PARSİYEL YÜKLERİN HER BİRİNİ TESLİM EDİLDİ OLARAK İŞARETLEYİN.');
    for(const id of trip.orderIds)data.orders.find(o=>o.id===id).delivery='TESLİM EDİLDİ';
  }
  trip.status = status;
  data.activity.unshift({ at: new Date().toISOString(), text: `${trip.code} · ${status}` });
}
export const deliveryStatus = (data,order) => order.delivery ?? (data.trips.find(t=>t.orderIds.includes(order.id))?.status==='TESLİM EDİLDİ'?'TESLİM EDİLDİ':'BEKLİYOR');
export function setDelivery(data,id,status) {
  const order=data.orders.find(o=>o.id===id);const trip=data.trips.find(t=>t.orderIds.includes(id));
  if(!order||!trip||trip.status==='PLANLANDI')throw new Error('ÖNCE SEFERİN YÜKLEMESİNİ BAŞLATIN.');
  const statuses=['BEKLİYOR','YÜKLENDİ','TESLİM EDİLDİ'];const current=deliveryStatus(data,order);
  if(statuses.indexOf(status)!==statuses.indexOf(current)+1)throw new Error('YÜK DURUMLARI SIRAYLA İLERLETİLİR.');
  if(status==='TESLİM EDİLDİ'&&trip.status!=='YOLDA')throw new Error('TESLİMAT İÇİN SEFER YOLDA OLMALI.');
  order.delivery=status;data.activity.unshift({at:new Date().toISOString(),text:`${order.code} · ${status}`});
}
export function csvCell(value) { const s = String(value ?? ''); return `"${(/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""')}"`; }
export const csv = rows => '\uFEFF'+rows.map(row => row.map(csvCell).join(';')).join('\r\n');
