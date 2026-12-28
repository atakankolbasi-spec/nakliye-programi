import type { Sefer } from '../alan/tipler'
import type { Depo } from '../oturum/bellek'
import { OturumHatasi, type HataKodu } from '../oturum/tipler'
import { cmrNoYaz, ILK_SEFER_NO, noSayisi, noYaz, seferDogrula, seferTemizle } from './kural'
import type { SeferGirdi, SeferKaydi, SeferKaynagi, YukKaydi } from './tipler'

export interface SeferKimligi {
  firmaId: string
  /** Rol ve firma durumu yazmaya izin veriyor mu. */
  yazabilir: boolean
}
type Durum = Record<string, SeferKaydi[]>
const ANAHTAR = 'nakliye-sefer-v1'
/** Firmaların son verdiği CMR sırası (firma kimliği → sayı). */
const SAYAC_ANAHTARI = 'nakliye-cmr-v1'
const at = (kod: HataKodu): never => {
  throw new OturumHatasi(kod)
}

/** Örnek verideki seferi kayıt biçimine çevirir (örnek gezintinin başlangıç listesi için). */
export function seferdenKayit(s: Sefer): SeferKaydi {
  const masraf = { yakit: 0, yol: 0, surucu: 0, diger: 0 }
  for (const m of s.masraflar) masraf[m.tur] += m.tutar
  const oz = s.arac.kaynak === 'ozmal' ? s.arac : null
  const ted = s.arac.kaynak === 'tedarikci' ? s.arac : null
  return {
    id: s.id, no: s.no, silindi: false, tur: s.tur, durum: s.durum, paraBirimi: s.paraBirimi, kur: s.kur, km: s.km ?? null,
    aracKaynak: s.arac.kaynak, cekiciId: oz?.cekiciId ?? '', dorseId: oz?.dorseId ?? '', surucuId: oz?.surucuId ?? '',
    tedarikciId: ted?.tedarikciId ?? '', tedPlaka: ted?.plaka ?? '', tedSurucu: ted?.surucuAdi ?? '', alisNavlunu: ted?.alisNavlunu ?? 0,
    masraf, not: '',
    yukler: s.yukler.map((y, i) => ({
      id: y.id, cmrNo: `${cmrNoYaz(noSayisi(s.no))}-${i + 1}`, bosaltma: null, gondericiAdres: '', aliciAdres: '', ambalaj: '', musteriId: y.musteriId, yuklemeYeri: y.yuklemeYeri, yuklemeTarihi: y.yuklemeTarihi, teslimYeri: y.teslimYeri, teslimTarihi: y.teslimTarihi,
      navlun: y.navlun, vadeGun: y.vadeGun, palet: y.palet ?? 0, kg: y.kg ?? 0, m3: y.m3 ?? 0, ldm: y.ldm ?? 0, gonderici: '', alici: '', malCinsi: '',
    })),
  }
}

/**
 * Sunucusuz sefer kaynağı: testler, geliştirme ve örnek veri gezintisi içindir.
 * Veritabanındaki kuralların aynısını uygular: firma ayrımı, yazma yetkisi, alan sınırları,
 * firmaya özel sıra numarası, kalıcı silme yok.
 */
export function bellekSeferler(depo: Depo | undefined, kim: SeferKimligi, tohum: SeferKaydi[] = []): SeferKaynagi {
  let bellek: Durum = {}
  const oku = (): Durum => {
    if (!depo) return structuredClone(bellek)
    try {
      const ham = depo.getItem(ANAHTAR)
      const d: unknown = ham ? JSON.parse(ham) : {}
      return d && typeof d === 'object' && !Array.isArray(d) ? (d as Durum) : {}
    } catch {
      return {}
    }
  }
  const yaz = (d: Durum) => {
    bellek = d
    depo?.setItem(ANAHTAR, JSON.stringify(d))
  }
  const benimkiler = (d: Durum): SeferKaydi[] => (d[kim.firmaId] ??= structuredClone(tohum))
  const hazirla = (g: SeferGirdi): SeferGirdi => {
    if (!kim.yazabilir) at('yetki_yok')
    if (Object.keys(seferDogrula(g)).length > 0) at('gecersiz_kayit')
    return seferTemizle(g)
  }
  /** Kimliği gelen yük bu seferin olmalı ve CMR numarasını korur; gelmeyene yeni kimlik ve sıradaki numara verilir. */
  let sayacBellek: Record<string, number> = {}
  /** Firmanın sıradaki CMR numarası; çıkarılan yükün numarası yeniden kullanılmaz. */
  const siradakiCmr = (): number => {
    let sayac = sayacBellek
    try {
      const ham = depo?.getItem(SAYAC_ANAHTARI)
      const o: unknown = ham ? JSON.parse(ham) : null
      if (o && typeof o === 'object' && !Array.isArray(o)) sayac = o as Record<string, number>
    } catch {
      // Bozuk kayıt: bellekteki sayaçla devam edilir.
    }
    const son = (Number(sayac[kim.firmaId]) || 0) + 1
    sayacBellek = { ...sayac, [kim.firmaId]: son }
    depo?.setItem(SAYAC_ANAHTARI, JSON.stringify(sayacBellek))
    return son
  }
  const yukleriKur = (g: SeferGirdi, eski: YukKaydi[]): YukKaydi[] =>
    g.yukler.map((y) => {
      const onceki = y.id ? eski.find((e) => e.id === y.id) : undefined
      if (y.id && !onceki) at('gecersiz_kayit')
      if (onceki) return { ...y, id: onceki.id, cmrNo: onceki.cmrNo, bosaltma: onceki.bosaltma }
      return { ...y, id: crypto.randomUUID(), cmrNo: cmrNoYaz(siradakiCmr()), bosaltma: null }
    })
  const degistir = (idler: string[], is: (s: SeferKaydi) => void) => {
    if (!kim.yazabilir) at('yetki_yok')
    const d = oku()
    const liste = benimkiler(d)
    const hedefler = idler.map((id) => liste.find((s) => s.id === id) ?? at('yetki_yok'))
    hedefler.forEach(is)
    yaz(d)
  }
  return {
    liste: async () => structuredClone(benimkiler(oku())),
    ekle: async (g) => {
      const temiz = hazirla(g)
      const d = oku()
      const liste = benimkiler(d)
      const sira = Math.max(ILK_SEFER_NO - 1, ...liste.map((s) => noSayisi(s.no))) + 1
      const kayit: SeferKaydi = { ...temiz, id: crypto.randomUUID(), no: noYaz(sira), silindi: false, yukler: yukleriKur(temiz, []) }
      liste.push(kayit)
      yaz(d)
      return structuredClone(kayit)
    },
    guncelle: async (id, g) => {
      const temiz = hazirla(g)
      const d = oku()
      const eski = benimkiler(d).find((s) => s.id === id) ?? at('yetki_yok')
      Object.assign(eski, temiz, { yukler: yukleriKur(temiz, eski.yukler) })
      yaz(d)
      return structuredClone(eski)
    },
    durumDegistir: async (id, durum) => degistir([id], (s) => (s.durum = durum)),
    sil: async (idler) => degistir(idler, (s) => (s.silindi = true)),
    geriAl: async (idler) => degistir(idler, (s) => (s.silindi = false)),
    bosaltmaSirala: async (seferId, yukIdler) =>
      degistir([seferId], (s) => {
        // Veritabanındaki kuralla aynı: silinmiş sefer değişmez; liste seferin bütün yüklerini bir kez içermelidir.
        if (s.silindi || yukIdler.length !== s.yukler.length || new Set(yukIdler).size !== yukIdler.length) at('gecersiz_kayit')
        const yeni = s.yukler.map((y) => ({ y, sira: yukIdler.indexOf(y.id) + 1 }))
        if (yeni.some((x) => x.sira === 0)) at('gecersiz_kayit')
        for (const x of yeni) x.y.bosaltma = x.sira
      }),
  }
}
