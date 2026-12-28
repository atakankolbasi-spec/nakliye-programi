import type { CariKaynagi } from '../cari/tipler'
import { filoOzeti } from '../filo/ozet'
import type { AracKaynagi, SurucuKaynagi } from '../filo/tipler'
import { kayittanSefer } from '../sefer/kural'
import type { SeferKaynagi } from '../sefer/tipler'
import { durumSay, seferSayfasi, seferSuz, type SeferSozlugu } from './demo'
import type { FirmaBilgisi, VeriKaynagi } from './kaynak'

export interface KayitKaynaklari {
  seferler: SeferKaynagi
  cariler: CariKaynagi
  araclar: AracKaynagi
  suruculer: SurucuKaynagi
}

/**
 * Pano ve listelerin okuduğu veri: firmanın kayıtlı seferleri, carileri, araçları ve sürücüleri.
 * Silinmiş seferler hesaba girmez; silinmiş cari, araç ve sürücünün adı eski seferlerde görünmeye devam eder.
 */
export function kayitKaynagi(bugun: () => string, firma: () => Promise<FirmaBilgisi>, k: KayitKaynaklari): VeriKaynagi {
  const cariler = async () => (await k.cariler.liste()).map((c) => ({ id: c.id, ad: c.kisaAd || c.unvan, tur: c.tur }))
  const suruculer = async () => (await k.suruculer.liste()).map((s) => ({ id: s.id, ad: s.ad }))
  const seferler = async () => (await k.seferler.liste()).filter((s) => !s.silindi).map(kayittanSefer)
  /** Açık seferdeki (planlandı, yüklendi, yolda) araç "seferde" sayılır; değilse kayıttaki durumu geçerlidir. */
  const araclar = async () => {
    const [liste, ozet] = [await k.araclar.liste(), filoOzeti(await seferler(), bugun())]
    return liste.map((a) => ({ id: a.id, plaka: a.plaka, tur: a.tur, durum: ozet.arac.get(a.id)?.acik ? ('seferde' as const) : a.durum }))
  }
  /** Arama yapılmıyorsa ad sözlüğüne gerek yoktur. */
  const sozluk = async (ara?: string): Promise<SeferSozlugu> =>
    ara?.trim() ? { cariler: await cariler(), araclar: await araclar(), suruculer: await suruculer() } : { cariler: [], araclar: [], suruculer: [] }
  return {
    bugun, firma, cariler, araclar, suruculer,
    seferler: async (f = {}) => seferSayfasi(seferSuz(await seferler(), await sozluk(f.ara), f, true), f),
    durumSayilari: async (f = {}) => durumSay(seferSuz(await seferler(), await sozluk(f.ara), f, false)),
  }
}
