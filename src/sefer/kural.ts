import type { Sefer, SeferDurumu, Yuk } from '../alan/tipler'
import { plakaDuzelt } from '../filo/kural'
import type { SeferGirdi, SeferKaydi, SeferMasrafi, YukGirdi } from './tipler'

/** Veritabanındaki sınırlarla aynı (supabase/migrations/0004_seferler.sql). */
export const SEFER_SINIRI = { yer: 80, yerEnAz: 2, ad: 120, adres: 200, ambalaj: 40, plaka: 20, not: 1000, yukEnCok: 40, tutar: 1_000_000_000, vade: 365, palet: 200, kg: 100_000, m3: 500, ldm: 30, km: 100_000, dorseLdm: 13.6, dorsePalet: 33 }
export const DURUM_SIRASI: SeferDurumu[] = ['planlandi', 'yuklendi', 'yolda', 'teslim_edildi', 'fatura_bekliyor', 'kapandi', 'iptal']
export const ILK_SEFER_NO = 1001

export type SeferHataTuru = 'zorunlu' | 'sayi' | 'tarih' | 'teslimOnce' | 'uzun' | 'kur' | 'yukYok' | 'cokYuk'
/** Alan adı → hata. Yük alanları "yuk.0.musteriId" biçimindedir. */
export type SeferHatalari = Record<string, SeferHataTuru>

export const bosYuk = (bugun: string): YukGirdi => ({
  musteriId: '', yuklemeYeri: '', yuklemeTarihi: bugun, teslimYeri: '', teslimTarihi: bugun, navlun: 0, vadeGun: 30,
  palet: 0, kg: 0, m3: 0, ldm: 0, gonderici: '', alici: '', malCinsi: '', gondericiAdres: '', aliciAdres: '', ambalaj: '',
})
export const bosSefer = (bugun: string): SeferGirdi => ({
  tur: 'yurtici', durum: 'planlandi', paraBirimi: 'TRY', kur: 1, km: null, aracKaynak: 'ozmal', cekiciId: '', dorseId: '', surucuId: '',
  tedarikciId: '', tedPlaka: '', tedSurucu: '', alisNavlunu: 0, masraf: { yakit: 0, yol: 0, surucu: 0, diger: 0 }, not: '', yukler: [bosYuk(bugun)],
})

const kirp = (m: string): string => m.replace(/\s+/g, ' ').trim()
const isoGun = /^\d{4}-\d{2}-\d{2}$/
const gunGecerli = (g: string): boolean => isoGun.test(g) && !Number.isNaN(Date.parse(`${g}T00:00:00Z`)) && new Date(`${g}T00:00:00Z`).toISOString().slice(0, 10) === g
const sayi = (n: number, enCok: number): boolean => Number.isFinite(n) && n >= 0 && n <= enCok
/** Sayı olmayan değer (NaN) olduğu gibi kalır; doğrulama onu hata olarak yakalar. */
const yuvarla = (n: number, hane = 2): number => (Number.isFinite(n) ? Math.round(n * 10 ** hane) / 10 ** hane : Number.NaN)

/** Kaydetmeden önce: boşlukları kırpar, plakayı düzeltir, kullanılmayan araç alanlarını boşaltır, TL'de kuru 1 yapar. */
export function seferTemizle(g: SeferGirdi): SeferGirdi {
  const oz = g.aracKaynak === 'ozmal'
  return {
    tur: g.tur, durum: g.durum, paraBirimi: g.paraBirimi, kur: g.paraBirimi === 'TRY' ? 1 : yuvarla(g.kur, 4), km: g.km === null ? null : Math.round(g.km),
    aracKaynak: g.aracKaynak,
    cekiciId: oz ? g.cekiciId : '', dorseId: oz ? g.dorseId : '', surucuId: oz ? g.surucuId : '',
    tedarikciId: oz ? '' : g.tedarikciId, tedPlaka: oz ? '' : plakaDuzelt(g.tedPlaka), tedSurucu: oz ? '' : kirp(g.tedSurucu), alisNavlunu: oz ? 0 : yuvarla(g.alisNavlunu),
    masraf: { yakit: yuvarla(g.masraf.yakit), yol: yuvarla(g.masraf.yol), surucu: yuvarla(g.masraf.surucu), diger: yuvarla(g.masraf.diger) },
    not: g.not.trim(),
    yukler: g.yukler.map((y) => ({
      ...(y.id ? { id: y.id } : {}), musteriId: y.musteriId, yuklemeYeri: kirp(y.yuklemeYeri), yuklemeTarihi: y.yuklemeTarihi, teslimYeri: kirp(y.teslimYeri), teslimTarihi: y.teslimTarihi,
      navlun: yuvarla(y.navlun), vadeGun: Math.round(y.vadeGun), palet: Math.round(y.palet), kg: yuvarla(y.kg), m3: yuvarla(y.m3), ldm: yuvarla(y.ldm),
      gonderici: kirp(y.gonderici), alici: kirp(y.alici), malCinsi: kirp(y.malCinsi),
      gondericiAdres: kirp(y.gondericiAdres), aliciAdres: kirp(y.aliciAdres), ambalaj: kirp(y.ambalaj),
    })),
  }
}

/** Temizlenmiş girdideki hatalı alanlar; boş nesne geçerli demektir. */
export function seferDogrula(ham: SeferGirdi): SeferHatalari {
  const g = seferTemizle(ham)
  const h: SeferHatalari = {}
  if (!Number.isFinite(g.kur) || g.kur <= 0 || g.kur > 100_000) h.kur = 'kur'
  if (g.km !== null && !sayi(g.km, SEFER_SINIRI.km)) h.km = 'sayi'
  if (g.aracKaynak === 'ozmal') {
    if (!g.cekiciId) h.cekiciId = 'zorunlu'
    if (!g.surucuId) h.surucuId = 'zorunlu'
  } else {
    if (!g.tedarikciId) h.tedarikciId = 'zorunlu'
    if (g.tedPlaka.length < 2) h.tedPlaka = 'zorunlu'
    else if (g.tedPlaka.length > SEFER_SINIRI.plaka) h.tedPlaka = 'uzun'
    if (g.tedSurucu.length > SEFER_SINIRI.ad) h.tedSurucu = 'uzun'
    if (!sayi(g.alisNavlunu, SEFER_SINIRI.tutar)) h.alisNavlunu = 'sayi'
  }
  for (const k of ['yakit', 'yol', 'surucu', 'diger'] as const) if (!sayi(g.masraf[k], SEFER_SINIRI.tutar)) h[`masraf.${k}`] = 'sayi'
  if (g.not.length > SEFER_SINIRI.not) h.not = 'uzun'
  if (g.yukler.length === 0) h.yukler = 'yukYok'
  if (g.yukler.length > SEFER_SINIRI.yukEnCok) h.yukler = 'cokYuk'
  g.yukler.forEach((y, i) => {
    const a = (alan: keyof YukGirdi) => `yuk.${i}.${alan}`
    if (!y.musteriId) h[a('musteriId')] = 'zorunlu'
    for (const yer of ['yuklemeYeri', 'teslimYeri'] as const) {
      if (y[yer].length < SEFER_SINIRI.yerEnAz) h[a(yer)] = 'zorunlu'
      else if (y[yer].length > SEFER_SINIRI.yer) h[a(yer)] = 'uzun'
    }
    if (!gunGecerli(y.yuklemeTarihi)) h[a('yuklemeTarihi')] = 'tarih'
    if (!gunGecerli(y.teslimTarihi)) h[a('teslimTarihi')] = 'tarih'
    else if (gunGecerli(y.yuklemeTarihi) && y.teslimTarihi < y.yuklemeTarihi) h[a('teslimTarihi')] = 'teslimOnce'
    if (!sayi(y.navlun, SEFER_SINIRI.tutar)) h[a('navlun')] = 'sayi'
    if (!Number.isInteger(y.vadeGun) || !sayi(y.vadeGun, SEFER_SINIRI.vade)) h[a('vadeGun')] = 'sayi'
    if (!Number.isInteger(y.palet) || !sayi(y.palet, SEFER_SINIRI.palet)) h[a('palet')] = 'sayi'
    if (!sayi(y.kg, SEFER_SINIRI.kg)) h[a('kg')] = 'sayi'
    if (!sayi(y.m3, SEFER_SINIRI.m3)) h[a('m3')] = 'sayi'
    if (!sayi(y.ldm, SEFER_SINIRI.ldm)) h[a('ldm')] = 'sayi'
    for (const m of ['gonderici', 'alici', 'malCinsi'] as const) if (y[m].length > SEFER_SINIRI.ad) h[a(m)] = 'uzun'
    for (const m of ['gondericiAdres', 'aliciAdres'] as const) if (y[m].length > SEFER_SINIRI.adres) h[a(m)] = 'uzun'
    if (y.ambalaj.length > SEFER_SINIRI.ambalaj) h[a('ambalaj')] = 'uzun'
  })
  return h
}

export interface SeferToplami {
  navlun: number
  masraf: number
  kar: number
  palet: number
  kg: number
  m3: number
  ldm: number
  musteri: number
}
const topla = (s: number[]): number => yuvarla(s.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0))
export const masrafToplami = (m: SeferMasrafi): number => topla([m.yakit, m.yol, m.surucu, m.diger])
/** Seferin kendi para biriminde toplamları. Kâr = navlun − (masraflar + tedarikçi alış navlunu). */
export function seferToplami(g: SeferGirdi): SeferToplami {
  const navlun = topla(g.yukler.map((y) => y.navlun))
  const masraf = topla([masrafToplami(g.masraf), g.aracKaynak === 'tedarikci' ? g.alisNavlunu : 0])
  return {
    navlun, masraf, kar: yuvarla(navlun - masraf), palet: topla(g.yukler.map((y) => y.palet)), kg: topla(g.yukler.map((y) => y.kg)),
    m3: topla(g.yukler.map((y) => y.m3)), ldm: topla(g.yukler.map((y) => y.ldm)), musteri: new Set(g.yukler.map((y) => y.musteriId).filter(Boolean)).size,
  }
}

/** "SF-1001" → 1001; tanınmayan numara 0. */
export const noSayisi = (no: string): number => Number(/(\d+)$/.exec(no)?.[1] ?? 0)
export const noYaz = (n: number): string => `SF-${n}`
/** CMR sıra numarası → "CMR-0007". */
export const cmrNoYaz = (n: number): string => `CMR-${String(n).padStart(4, '0')}`
/** Ladelist numarası sefer numarasıyla aynı sayıyı taşır: SF-1001 → LL-1001. */
export const ladelistNo = (seferNo: string): string => `LL-${noSayisi(seferNo)}`

/** Kayıttaki seferi, pano ve liste hesaplarının kullandığı ortak biçime çevirir. */
export function kayittanSefer(k: SeferKaydi): Sefer {
  const masraflar = (['yakit', 'yol', 'surucu', 'diger'] as const).map((tur) => ({ tur, tutar: k.masraf[tur] })).filter((m) => m.tutar > 0)
  const yukler: Yuk[] = k.yukler.map((y) => ({
    id: y.id, musteriId: y.musteriId, yuklemeYeri: y.yuklemeYeri, yuklemeTarihi: y.yuklemeTarihi, teslimYeri: y.teslimYeri, teslimTarihi: y.teslimTarihi,
    navlun: y.navlun, vadeGun: y.vadeGun, palet: y.palet, kg: y.kg, m3: y.m3, ldm: y.ldm,
  }))
  return {
    id: k.id, no: k.no, tur: k.tur, durum: k.durum, paraBirimi: k.paraBirimi, kur: k.kur, ...(k.km !== null ? { km: k.km } : {}), yukler, masraflar,
    arac: k.aracKaynak === 'ozmal'
      ? { kaynak: 'ozmal', cekiciId: k.cekiciId, ...(k.dorseId ? { dorseId: k.dorseId } : {}), surucuId: k.surucuId }
      : { kaynak: 'tedarikci', tedarikciId: k.tedarikciId, plaka: k.tedPlaka, surucuAdi: k.tedSurucu, alisNavlunu: k.alisNavlunu },
  }
}

/**
 * Formda yazılan sayıyı okur: "2.650" → 2650, "5,6" → 5.6, "1.250,50" → 1250.5, "16.8" → 16.8.
 * Boş alan 0 sayılır; sayı olmayan metin NaN döner (form bunu hata olarak gösterir).
 * Tek noktalı "36.525" belirsizdir: tutarlarda binlik ayracıdır (36525); kur, m³ ve LDM gibi
 * küçük ölçülerde `kesirli` verilir ve nokta ondalık sayılır (36,525).
 */
export function sayiOku(ham: string, kesirli = false): number {
  const m = ham.replace(/\s+/g, '')
  if (m === '') return 0
  if (!/^\d[\d.,]*$/.test(m)) return Number.NaN
  if (m.includes(',')) return /^\d{1,3}(\.\d{3})*,\d+$|^\d+,\d+$/.test(m) ? Number(m.replace(/\./g, '').replace(',', '.')) : Number.NaN
  if (kesirli && /^\d+\.\d+$/.test(m)) return Number(m)
  if (/^\d{1,3}(\.\d{3})+$/.test(m)) return Number(m.replace(/\./g, ''))
  return /^\d+(\.\d+)?$/.test(m) ? Number(m) : Number.NaN
}
/** Sayıyı forma yazılacak hale getirir: 0 → boş, 5.6 → "5,6". */
export const sayiYaz = (n: number | null): string => (n === null || !Number.isFinite(n) || n === 0 ? '' : String(n).replace('.', ','))
/** "9.000", "5,60": ekranda gösterilen ölçü. */
export const olcuYaz = (n: number, kesir = 0): string => n.toLocaleString('tr-TR', { minimumFractionDigits: kesir, maximumFractionDigits: kesir })
