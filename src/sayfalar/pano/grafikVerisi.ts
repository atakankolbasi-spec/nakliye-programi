import { panoyaGirer, seferGider, seferSatis, yuklemeTarihi } from '../../alan/hesap'
import type { Cari, MasrafTuru, Sefer } from '../../alan/tipler'

/** Kuru geçerli, planlandı/iptal olmayan seferler (dönem bakılmadan). */
const sayilir = (s: Sefer) => panoyaGirer(s, { bas: '0000-00-00', bit: '9999-99-99' })

/** Seferin güzergâh adı: ilk yükleme yeri → son teslim yeri. */
export function guzergah(s: Sefer): string {
  if (s.yukler.length === 0) return '—'
  return `${s.yukler[0].yuklemeYeri} → ${s.yukler[s.yukler.length - 1].teslimYeri}`
}

/** Yılın 12 ayı için TL gelir ve gider. */
export function aylikGelirGider(seferler: Sefer[], yil: number): { ay: number; gelir: number; gider: number }[] {
  const aylar = Array.from({ length: 12 }, (_, i) => ({ ay: i + 1, gelir: 0, gider: 0 }))
  for (const s of seferler.filter(sayilir)) {
    const t = yuklemeTarihi(s)
    if (Number(t.slice(0, 4)) !== yil) continue
    const a = aylar[Number(t.slice(5, 7)) - 1]
    if (!a) continue
    a.gelir += seferSatis(s) * s.kur
    a.gider += seferGider(s) * s.kur
  }
  return aylar
}

export function enYogunGuzergahlar(seferler: Sefer[], n: number): { ad: string; adet: number }[] {
  const say = new Map<string, number>()
  for (const s of seferler.filter(sayilir)) say.set(guzergah(s), (say.get(guzergah(s)) ?? 0) + 1)
  return [...say].map(([ad, adet]) => ({ ad, adet })).sort((a, b) => b.adet - a.adet || a.ad.localeCompare(b.ad, 'tr')).slice(0, n)
}

export type GiderTuru = MasrafTuru | 'tedarikci'

/** Gider kalemleri, TL; büyükten küçüğe. Toplam 0 ise boş dizi. */
export function giderDagilimi(seferler: Sefer[]): { tur: GiderTuru; tutar: number; yuzde: number }[] {
  const t = new Map<GiderTuru, number>()
  const ekle = (tur: GiderTuru, tutar: number) => {
    if (Number.isFinite(tutar) && tutar > 0) t.set(tur, (t.get(tur) ?? 0) + tutar)
  }
  for (const s of seferler.filter(sayilir)) {
    for (const m of s.masraflar) ekle(m.tur, m.tutar * s.kur)
    if (s.arac.kaynak === 'tedarikci') ekle('tedarikci', s.arac.alisNavlunu * s.kur)
  }
  const toplam = [...t.values()].reduce((a, b) => a + b, 0)
  if (toplam <= 0) return []
  return [...t].map(([tur, tutar]) => ({ tur, tutar, yuzde: (tutar / toplam) * 100 })).sort((a, b) => b.tutar - a.tutar)
}

/** Müşteri gelirleri yük navlunlarından, TL. */
export function enCokMusteriler(seferler: Sefer[], cariler: Cari[], n: number): { ad: string; gelir: number }[] {
  const t = new Map<string, number>()
  for (const s of seferler.filter(sayilir)) {
    for (const y of s.yukler) {
      if (Number.isFinite(y.navlun)) t.set(y.musteriId, (t.get(y.musteriId) ?? 0) + y.navlun * s.kur)
    }
  }
  return [...t]
    .map(([id, gelir]) => ({ ad: cariler.find((c) => c.id === id)?.ad ?? '—', gelir }))
    .filter((m) => m.gelir > 0)
    .sort((a, b) => b.gelir - a.gelir)
    .slice(0, n)
}
