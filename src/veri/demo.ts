import { donemde, yuklemeTarihi } from '../alan/hesap'
import type { Sefer, SeferDurumu } from '../alan/tipler'
import { DEMO_BUGUN, DEMO_FIRMA, araclar, cariler, seferler, suruculer } from './demoVeri'
import type { SeferFiltre, VeriKaynagi } from './kaynak'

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

function aramaMetni(s: Sefer): string {
  const parcalar: string[] = [s.no]
  for (const y of s.yukler) {
    parcalar.push(y.yuklemeYeri, y.teslimYeri, cariler.find((c) => c.id === y.musteriId)?.ad ?? '')
  }
  if (s.arac.kaynak === 'ozmal') {
    const a = s.arac
    parcalar.push(
      araclar.find((x) => x.id === a.cekiciId)?.plaka ?? '',
      araclar.find((x) => x.id === a.dorseId)?.plaka ?? '',
      suruculer.find((x) => x.id === a.surucuId)?.ad ?? '',
    )
  } else {
    const a = s.arac
    parcalar.push(a.plaka, a.surucuAdi, cariler.find((c) => c.id === a.tedarikciId)?.ad ?? '')
  }
  return sadelestir(parcalar.join(' | '))
}

function suz(f: SeferFiltre, durumDahil: boolean): Sefer[] {
  const ara = sadelestir(f.ara ?? '')
  return seferler
    .filter(
      (s) =>
        (!f.donem || donemde(s, f.donem)) &&
        (!f.tur || s.tur === f.tur) &&
        (!durumDahil || !f.durum || s.durum === f.durum) &&
        (ara === '' || aramaMetni(s).includes(ara)),
    )
    .sort((a, b) => yuklemeTarihi(b).localeCompare(yuklemeTarihi(a)) || b.no.localeCompare(a.no, 'tr', { numeric: true }))
}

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
    seferler: async (f = {}) => {
      const hepsi = suz(f, true)
      const boy = f.sayfaBoyu === undefined ? VARSAYILAN_SAYFA_BOYU : Math.max(0, Math.floor(f.sayfaBoyu))
      if (boy === 0) return { satirlar: hepsi, toplam: hepsi.length }
      const sayfa = Math.max(1, Math.floor(f.sayfa ?? 1) || 1)
      return { satirlar: hepsi.slice((sayfa - 1) * boy, sayfa * boy), toplam: hepsi.length }
    },
    durumSayilari: async (f = {}) => {
      const say: Partial<Record<SeferDurumu, number>> = {}
      for (const s of suz(f, false)) say[s.durum] = (say[s.durum] ?? 0) + 1
      return say
    },
  }
}
