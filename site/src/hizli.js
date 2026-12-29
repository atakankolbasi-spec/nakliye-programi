// Tek ekrandan sefer açma: yük bilgisinden sipariş(ler)i, araç bilgisinden seferi birlikte oluşturur.
import {upper, convert, isoToday, validateOrder, validateTrip} from './domain.js';

const sayi = v => v === '' || v == null ? 0 : Number(v);
const sonraki = (liste, taban) => Math.max(taban, ...liste.map(x => Number(x.code.split('-')[1]))) + 1;

/** Müşterinin en son siparişindeki yük bilgileri; yoksa null. */
export function sonIs(data, customerId) {
  const o = data.orders.filter(x => x.customerId === customerId).at(-1);
  return o ? {origin: o.origin, destination: o.destination, weight: o.weight, type: o.type, amount: o.amount, currency: o.currency} : null;
}

/** Yük ücretleri toplamı eksi gider, hedef para biriminde. */
export function hizliKar(loads, cost, costCurrency, rates, target) {
  const gelir = loads.reduce((s, y) => s + convert(sayi(y.amount), y.currency, target, rates), 0);
  return Math.round(gelir - convert(sayi(cost), costCurrency, target, rates));
}

/**
 * Siparişleri ve seferi birlikte ekler. Herhangi bir kural bozulursa hiçbir şey eklenmez.
 * girdi: {loads:[{customerId,origin,destination,weight,type,amount,currency}], vehicleId, driverId, date,
 *         cost, costCurrency, rates, branch?, executor?, transfer?, paid?, due?, notes?, international?, payDue?}
 */
export function hizliSefer(data, girdi) {
  const yukler = girdi.loads ?? [];
  if (!yukler.length) throw new Error('EN AZ BİR YÜK GİRİN.');
  const arac = data.vehicles.find(v => v.id === girdi.vehicleId);
  const sube = girdi.branch || arac?.branch;
  const bugun = isoToday();
  const taslak = structuredClone(data);
  let no = sonraki(data.orders, 2000);
  const orders = yukler.map(y => ({
    id: crypto.randomUUID(), code: `SP-${no++}`, customerId: y.customerId, branch: sube,
    origin: upper(y.origin).trim(), destination: upper(y.destination).trim(),
    type: yukler.length > 1 ? 'PARSİYEL' : y.type, weight: sayi(y.weight), amount: sayi(y.amount), currency: y.currency,
    paid: yukler.length > 1 ? 0 : sayi(girdi.paid), date: bugun, due: girdi.due || bugun, rates: {...girdi.rates}, notes: upper(girdi.notes).trim(),
  }));
  for (const o of orders) { validateOrder(o, taslak); taslak.orders.push(o); }
  const trip = {
    id: crypto.randomUUID(), code: `SF-${sonraki(data.trips, 1047)}`, orderIds: orders.map(o => o.id),
    owner: sube, executor: girdi.executor || sube, origin: orders[0].origin, destination: orders.at(-1).destination,
    vehicleId: girdi.vehicleId, driverId: girdi.driverId,
    international: girdi.international ?? orders.some(o => o.currency !== 'TRY'),
    status: 'PLANLANDI', cost: sayi(girdi.cost), transfer: sayi(girdi.transfer), currency: girdi.costCurrency, rates: {...girdi.rates}, date: girdi.date,
  };
  validateTrip(trip, taslak);
  if (trip.owner === trip.executor) trip.transfer = 0;
  if (girdi.payDue && arac?.carrierId) trip.payDue = girdi.payDue;
  data.orders.push(...orders); data.trips.push(trip);
  data.activity.unshift({at: new Date().toISOString(), text: `${trip.code} · SEFER AÇILDI · ${orders.map(o => o.code).join(', ')}`});
  return {trip, orders};
}
