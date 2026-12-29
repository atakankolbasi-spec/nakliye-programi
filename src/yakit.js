// Motorin fiyatları: sunucudan gelen şehir / kapı / ülke fiyatları ile firmanın elle girdiği fiyatları tek listede toplar.
import {CURRENCIES, isDate} from './domain.js';

/** Açık kaynağı bulunmayan sınır kapıları ve ülkeler; fiyatı firma elle girer. */
export const ELLE_KAPILAR = ['HABUR', 'SARP', 'CİLVEGÖZÜ', 'ÖNCÜPINAR', 'DİLUCU', 'TÜRKGÖZÜ', 'GÜRBULAK'];
export const ELLE_ULKELER = ['İRAN', 'IRAK', 'AZERBAYCAN'];
const BOS = {tarih: {}, iller: {}, kapilar: {}, ulkeler: {}};
const nesne = v => v && typeof v === 'object' && !Array.isArray(v);
let hazne = BOS;

/** Sunucu yanıtını yükler; biçimi bozuksa otomatik fiyatlar boş kalır. */
export function yakitYukle(v) {
  hazne = nesne(v) && nesne(v.iller) && nesne(v.kapilar) && nesne(v.ulkeler) ? {tarih: nesne(v.tarih) ? v.tarih : {}, iller: v.iller, kapilar: v.kapilar, ulkeler: v.ulkeler} : BOS;
  return hazne !== BOS;
}
const sirala = l => l.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
const gecerli = f => Number.isFinite(f) && f > 0;

/** Seçilebilir bütün yerler: önce sınır kapıları, sonra şehirler, sonra ülkeler. */
export function yakitYerleri(data) {
  const elle = data.fuel ?? {};
  const yer = (id, ad, tur, fiyat, para, tarih) => ({id, ad, tur, fiyat: gecerli(fiyat) ? fiyat : null, para, tarih: tarih ?? null, elle: false});
  const elleYer = (id, ad, tur) => { const k = elle[id]; return {id, ad, tur, fiyat: k?.price ?? null, para: k?.currency ?? (tur === 'ÜLKE' ? 'EUR' : 'TRY'), tarih: k?.date ?? null, elle: true}; };
  const kapilar = Object.entries(hazne.kapilar).map(([ad, f]) => yer('kapi:' + ad, ad, 'SINIR KAPISI', f, 'TRY', hazne.tarih.kapi));
  for (const ad of ELLE_KAPILAR) if (!kapilar.some(k => k.ad === ad)) kapilar.push(elleYer('kapi:' + ad, ad, 'SINIR KAPISI'));
  const sehirler = [];
  for (const [il, v] of Object.entries(hazne.iller)) {
    sehirler.push(yer('il:' + il, il, 'ŞEHİR', v?.fiyat, 'TRY', hazne.tarih.il));
    for (const [ilce, f] of Object.entries(v?.ilceler ?? {})) sehirler.push(yer(`ilce:${il}/${ilce}`, `${il} / ${ilce}`, 'ŞEHİR', f, 'TRY', hazne.tarih.il));
  }
  const ulkeler = Object.values(hazne.ulkeler).filter(u => typeof u?.ad === 'string').map(u => yer('ulke:' + u.ad, u.ad, 'ÜLKE', u.fiyat, 'EUR', u.tarih ?? hazne.tarih.ulke));
  for (const ad of ELLE_ULKELER) if (!ulkeler.some(u => u.ad === ad)) ulkeler.push(elleYer('ulke:' + ad, ad, 'ÜLKE'));
  return [...sirala(kapilar), ...sirala(sehirler), ...sirala(ulkeler)].filter(y => y.elle || y.fiyat !== null);
}

/** Kaynağı olmayan yerin fiyatını firmanın kaydına yazar; boş fiyat kaydı siler. */
export function yakitElle(data, id, price, currency, date) {
  const hedef = yakitYerleri(data).find(y => y.id === id);
  if (!hedef) throw new Error('YER BULUNAMADI.');
  if (!hedef.elle) throw new Error('BU YERİN FİYATI KENDİLİĞİNDEN GELİR.');
  data.fuel ??= {};
  if (price === '' || price == null) { delete data.fuel[id]; return null; }
  const n = Number(price);
  if (!gecerli(n) || n > 100000 || !CURRENCIES.includes(currency) || !isDate(date)) throw new Error('FİYAT, PARA BİRİMİ VE TARİHİ KONTROL EDİN.');
  return data.fuel[id] = {price: Math.round(n * 1000) / 1000, currency, date};
}

/** Litre × litre fiyatı; eksik bilgi varsa null. */
export function yakitTutar(unit, litres) {
  const b = Number(unit), l = Number(litres);
  return unit !== '' && gecerli(b) && gecerli(l) ? {amount: Math.round(b * l * 100) / 100} : null;
}
const sayi = n => new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 3}).format(n);
export const yakitNot = (yer, litres, unit, currency) => `YAKIT · ${yer.ad}${yer.tur === 'SINIR KAPISI' ? ' SINIR KAPISI' : ''} · ${sayi(Number(litres))} LT × ${sayi(Number(unit))} ${currency === 'TRY' ? 'TL' : currency}`;
