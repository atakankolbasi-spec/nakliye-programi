import type { Depo } from '../oturum/bellek'
import { OturumHatasi, type HataKodu } from '../oturum/tipler'
import { adaGore, aracDogrula, aracTemizle, plakaDuz, plakayaGore, surucuDogrula, surucuTemizle } from './kural'
import type { AracGirdi, AracKaydi, AracKaynagi, FiloKimligi, KayitKaynagi, SurucuGirdi, SurucuKaydi, SurucuKaynagi } from './tipler'

const at = (kod: HataKodu): never => {
  throw new OturumHatasi(kod)
}

interface Ayar<G, K> {
  anahtar: string
  /** Girdiyi doğrular ve temizler; geçersizse hata atar. */
  hazirla(g: G): G
  sirala(a: K, b: K): number
  /** Kayıt (ya da geri alma) öncesi kural: firmanın öbür kayıtlarıyla çakışma. */
  cakisma?(aday: G, digerleri: K[]): void
  /** Okuyana göre gizlenecek alanlar. */
  goster?(k: K): K
  /** Yazarken korunacak alanlar: gizli alanları göremeyen biri onları silemez. */
  birlestir?(eski: K | undefined, yeni: G): G
}

/**
 * Sunucusuz kayıt deposu: testler, geliştirme ve örnek veri gezintisi içindir.
 * Veritabanındaki kuralların aynısını uygular: firma ayrımı, yazma yetkisi, kalıcı silme yok.
 * `tohum`, henüz hiç kaydı olmayan firmaya verilen başlangıç listesidir (örnek veri).
 */
function bellekDeposu<G extends object, K extends G & { id: string; silindi: boolean }>(
  depo: Depo | undefined, kim: FiloKimligi, tohum: K[], ayar: Ayar<G, K>,
): KayitKaynagi<G, K> {
  type Durum = Record<string, K[]>
  let bellek: Durum = {}
  const oku = (): Durum => {
    if (!depo) return structuredClone(bellek)
    try {
      const ham = depo.getItem(ayar.anahtar)
      const d: unknown = ham ? JSON.parse(ham) : {}
      return d && typeof d === 'object' && !Array.isArray(d) ? (d as Durum) : {}
    } catch {
      return {}
    }
  }
  const yaz = (d: Durum) => {
    bellek = d
    depo?.setItem(ayar.anahtar, JSON.stringify(d))
  }
  const benimkiler = (d: Durum): K[] => (d[kim.firmaId] ??= structuredClone(tohum))
  const goster = (k: K): K => structuredClone(ayar.goster ? ayar.goster(k) : k)
  const yazabilmeli = () => {
    if (!kim.yazabilir) at('yetki_yok')
  }
  /** Başka firmanın ya da olmayan bir kaydın kimliği gelirse hiçbir şey değişmez. */
  const isaretle = (idler: string[], silindi: boolean) => {
    yazabilmeli()
    const d = oku()
    const liste = benimkiler(d)
    const hedefler = idler.map((id) => liste.find((k) => k.id === id) ?? at('yetki_yok'))
    for (const k of hedefler) {
      if (!silindi) ayar.cakisma?.(k, liste.filter((x) => x.id !== k.id && !x.silindi))
      k.silindi = silindi
    }
    yaz(d)
  }
  return {
    liste: async () => benimkiler(oku()).map(goster).sort(ayar.sirala),
    ekle: async (g) => {
      yazabilmeli()
      const temiz = ayar.hazirla(ayar.birlestir ? ayar.birlestir(undefined, g) : g)
      const d = oku()
      const liste = benimkiler(d)
      ayar.cakisma?.(temiz, liste.filter((x) => !x.silindi))
      const kayit = { ...temiz, id: crypto.randomUUID(), silindi: false } as K
      liste.push(kayit)
      yaz(d)
      return goster(kayit)
    },
    guncelle: async (id, g) => {
      yazabilmeli()
      const d = oku()
      const liste = benimkiler(d)
      const eski = liste.find((k) => k.id === id) ?? at('yetki_yok')
      const temiz = ayar.hazirla(ayar.birlestir ? ayar.birlestir(eski, g) : g)
      if (!eski.silindi) ayar.cakisma?.(temiz, liste.filter((x) => x.id !== id && !x.silindi))
      Object.assign(eski, temiz)
      yaz(d)
      return goster(eski)
    },
    sil: async (idler) => isaretle(idler, true),
    geriAl: async (idler) => isaretle(idler, false),
  }
}

/** Sunucusuz araç kaynağı. Aynı firmada aynı plaka iki kez olamaz (silinmişler sayılmaz). */
export function bellekAraclar(depo: Depo | undefined, kim: FiloKimligi, tohum: AracKaydi[] = []): AracKaynagi {
  return bellekDeposu<AracGirdi, AracKaydi>(depo, kim, tohum, {
    anahtar: 'nakliye-arac-v1',
    hazirla: (g) => (Object.keys(aracDogrula(g)).length > 0 ? at('gecersiz_kayit') : aracTemizle(g)),
    sirala: plakayaGore,
    cakisma: (aday, digerleri) => {
      if (digerleri.some((x) => plakaDuz(x.plaka) === plakaDuz(aday.plaka))) at('plaka_kayitli')
    },
  })
}

/** Sunucusuz sürücü kaynağı. Kimlik bilgilerini yalnızca `kimlikGorur` olan okur. */
export function bellekSuruculer(depo: Depo | undefined, kim: FiloKimligi, tohum: SurucuKaydi[] = []): SurucuKaynagi {
  return bellekDeposu<SurucuGirdi, SurucuKaydi>(depo, kim, tohum, {
    anahtar: 'nakliye-surucu-v1',
    hazirla: (g) => (Object.keys(surucuDogrula(g)).length > 0 ? at('gecersiz_kayit') : surucuTemizle(g)),
    sirala: adaGore,
    goster: (k) => (kim.kimlikGorur ? k : { ...k, tcNo: '', ehliyetNo: '' }),
    birlestir: (eski, yeni) => (kim.kimlikGorur ? yeni : { ...yeni, tcNo: eski?.tcNo ?? '', ehliyetNo: eski?.ehliyetNo ?? '' }),
  })
}
