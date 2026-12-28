import { yuklemeTarihi } from '../alan/hesap'
import type { Sefer } from '../alan/tipler'
import { sadelestir } from '../veri/demo'
import { DIGER_YERLER, ILLER } from './sehirler'
import { HARITA } from './ulkeler'

export interface Nokta { x: number; y: number }

/** Boylam/enlem → harita çizim koordinatı. Sayı değilse null. */
export function izdusum(boylam: number, enlem: number): Nokta | null {
  if (!Number.isFinite(boylam) || !Number.isFinite(enlem)) return null
  return {
    x: Math.round((boylam - HARITA.bati) * HARITA.enlemOlcegi * HARITA.olcek * 10) / 10,
    y: Math.round((HARITA.kuzey - enlem) * HARITA.olcek * 10) / 10,
  }
}

const dizin = new Map<string, Nokta>()
for (const [ad, [enlem, boylam]] of [...Object.entries(DIGER_YERLER), ...Object.entries(ILLER)]) {
  const n = izdusum(boylam, enlem)
  if (n) dizin.set(sadelestir(ad), n)
}

/** Yer adından harita noktası. 'İstanbul / Tuzla', 'istanbul (Avrupa)' gibi yazımlarda ilk parça aranır. */
export function yerBul(ad: string): Nokta | null {
  const tam = sadelestir(ad)
  if (!tam) return null
  return dizin.get(tam) ?? dizin.get(sadelestir(tam.split(/[/,(\-–]/)[0] ?? '')) ?? null
}

const gun = (iso: string): number => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? Date.parse(`${iso}T00:00:00Z`) : Number.NaN)

/** Seferin yolun neresinde olduğu (0–1). Gerçek konum değil; tarihlere göre tahmin. */
export function ilerleme(s: Sefer, bugun: string): number {
  if (s.durum === 'planlandi' || s.durum === 'yuklendi' || s.durum === 'iptal') return 0
  if (s.durum !== 'yolda') return 1
  const bas = gun(yuklemeTarihi(s))
  const bit = gun(s.yukler.map((y) => y.teslimTarihi).sort().at(-1) ?? '')
  const simdi = gun(bugun)
  if (!(bit > bas) || !Number.isFinite(simdi)) return 0.5
  return Math.min(0.95, Math.max(0.05, (simdi - bas) / (bit - bas)))
}

const y1 = (n: number) => (Math.round(n * 10) / 10).toString()

/** İki nokta arasında hafif kavisli yol; t (0–1) kadarı ve o andaki nokta. */
export function egri(a: Nokta, b: Nokta, t: number): { tamYol: string; gidilenYol: string; nokta: Nokta } {
  const kavis = a.x <= b.x ? -0.16 : 0.16
  const k = { x: (a.x + b.x) / 2 + (b.y - a.y) * kavis, y: (a.y + b.y) / 2 - (b.x - a.x) * kavis }
  const p = { x: a.x + (k.x - a.x) * t, y: a.y + (k.y - a.y) * t }
  const q = { x: k.x + (b.x - k.x) * t, y: k.y + (b.y - k.y) * t }
  const nokta = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
  return {
    tamYol: `M${y1(a.x)} ${y1(a.y)}Q${y1(k.x)} ${y1(k.y)} ${y1(b.x)} ${y1(b.y)}`,
    gidilenYol: `M${y1(a.x)} ${y1(a.y)}Q${y1(p.x)} ${y1(p.y)} ${y1(nokta.x)} ${y1(nokta.y)}`,
    nokta,
  }
}

export interface Rota { bas: Nokta; bit: Nokta; oran: number; tamYol: string; gidilenYol: string; arac: Nokta }

/** Seferin haritadaki yolu: ilk yükleme yeri → son teslim yeri. Yerler bulunamazsa null. */
export function seferRotasi(s: Sefer, bugun: string): Rota | null {
  const ilk = s.yukler[0]
  const son = s.yukler[s.yukler.length - 1]
  if (!ilk || !son) return null
  const bas = yerBul(ilk.yuklemeYeri)
  const bit = yerBul(son.teslimYeri)
  if (!bas || !bit || (bas.x === bit.x && bas.y === bit.y)) return null
  const oran = ilerleme(s, bugun)
  const e = egri(bas, bit, oran)
  return { bas, bit, oran, tamYol: e.tamYol, gidilenYol: e.gidilenYol, arac: e.nokta }
}
