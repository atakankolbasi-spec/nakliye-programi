import { donemde, yuklemeTarihi } from '../alan/hesap'
import type { Arac, Cari, Sefer, SeferDurumu, Surucu } from '../alan/tipler'
import { DEMO_BUGUN, DEMO_FIRMA, araclar, cariler, seferler, suruculer } from './demoVeri'
import type { Sayfa, SeferFiltre, VeriKaynagi } from './kaynak'

const VARSAYILAN_SAYFA_BOYU = 8
const isoGun = /^\d{4}-\d{2}-\d{2}$/

/** Arama için: küçük harf, I/ı/İ/i tek harf, aksansız (ü→u, ş→s), fazla boşluksuz. */
export const sadelestir = (m: string): string =>
  m
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export interface SeferSozlugu {
  cariler: Cari[]
  araclar: Arac[]
  suruculer: Surucu[]
}

function aramaMetni(s: Sefer, z: SeferSozlugu): string {
  const parcalar: string[] = [s.no]
  for (const y of s.yukler) {
    parcalar.push(y.yuklemeYeri, y.teslimYeri, z.cariler.find((c) => c.id === y.musteriId)?.ad ?? '')
  }
  if (s.arac.kaynak === 'ozmal') {
    const a = s.arac
    parcalar.push(
      z.araclar.find((x) => x.id === a.cekiciId)?.plaka ?? '',
      z.araclar.find((x) => x.id === a.dorseId)?.plaka ?? '',
      z.suruculer.find((x) => x.id === a.surucuId)?.ad ?? '',
    )
  } else {
    const a = s.arac
    parcalar.push(a.plaka, a.surucuAdi, z.cariler.find((c) => c.id === a.tedarikciId)?.ad ?? '')
  }
  return sadelestir(parcalar.join(' | '))
}

/** Seferleri süzer ve yükleme tarihine göre yeniden eskiye sıralar. */
export function seferSuz(liste: Sefer[], z: SeferSozlugu, f: SeferFiltre, durumDahil: boolean): Sefer[] {
  const ara = sadelestir(f.ara ?? '')
  return liste
    .filter(
      (s) =>
        (!f.donem || donemde(s, f.donem)) &&
        (!f.tur || s.tur === f.tur) &&
        (!durumDahil || !f.durum || s.durum === f.durum) &&
        (ara === '' || aramaMetni(s, z).includes(ara)),
    )
    .sort((a, b) => yuklemeTarihi(b).localeCompare(yuklemeTarihi(a)) || b.no.localeCompare(a.no, 'tr', { numeric: true }))
}
/** Süzülmüş listeden istenen sayfa. sayfaBoyu verilmezse 8; 0 verilirse tümü. */
export function seferSayfasi(hepsi: Sefer[], f: SeferFiltre): Sayfa<Sefer> {
  const boy = f.sayfaBoyu === undefined ? VARSAYILAN_SAYFA_BOYU : Math.max(0, Math.floor(f.sayfaBoyu))
  if (boy === 0) return { satirlar: hepsi, toplam: hepsi.length }
  const sayfa = Math.max(1, Math.floor(f.sayfa ?? 1) || 1)
  return { satirlar: hepsi.slice((sayfa - 1) * boy, sayfa * boy), toplam: hepsi.length }
}
export function durumSay(liste: Sefer[]): Partial<Record<SeferDurumu, number>> {
  const say: Partial<Record<SeferDurumu, number>> = {}
  for (const s of liste) say[s.durum] = (say[s.durum] ?? 0) + 1
  return say
}
const suz = (f: SeferFiltre, durumDahil: boolean): Sefer[] => seferSuz(seferler, { cariler, araclar, suruculer }, f, durumDahil)

/** Bellek içi örnek veri. Hiçbir şey kaydetmez. */
export function demoKaynak(bugun?: string): VeriKaynagi {
  const gecerli = (g: string) => isoGun.test(g) && new Date(`${g}T00:00:00Z`).toISOString().slice(0, 10) === g
  const gun = bugun && gecerli(bugun) ? bugun : DEMO_BUGUN
  return {
    bugun: () => gun,
    firma: async () => ({ ...DEMO_FIRMA }),
    cariler: async () => cariler,
    araclar: async () => araclar,
    suruculer: async () => suruculer,
    seferler: async (f = {}) => seferSayfasi(suz(f, true), f),
    durumSayilari: async (f = {}) => durumSay(suz(f, false)),
  }
}
