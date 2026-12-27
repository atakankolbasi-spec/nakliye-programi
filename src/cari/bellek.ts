import type { Depo } from '../oturum/bellek'
import { OturumHatasi, type HataKodu } from '../oturum/tipler'
import { adaGore, cariDogrula, cariTemizle } from './kural'
import type { CariGirdi, CariKaydi, CariKaynagi } from './tipler'

export interface CariKimligi {
  firmaId: string
  /** Rol ve firma durumu yazmaya izin veriyor mu. */
  yazabilir: boolean
}
type Durum = Record<string, CariKaydi[]>
const ANAHTAR = 'nakliye-cari-v1'
const at = (kod: HataKodu): never => {
  throw new OturumHatasi(kod)
}

/**
 * Sunucusuz cari kaynağı: testler, geliştirme ve örnek veri gezintisi içindir.
 * Veritabanındaki kuralların aynısını uygular: firma ayrımı, yazma yetkisi, alan sınırları, kalıcı silme yok.
 * `tohum`, henüz hiç kaydı olmayan firmaya verilen başlangıç listesidir (örnek veri).
 */
export function bellekCariler(depo: Depo | undefined, kim: CariKimligi, tohum: CariKaydi[] = []): CariKaynagi {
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
  const benimkiler = (d: Durum): CariKaydi[] => (d[kim.firmaId] ??= structuredClone(tohum))
  const hazirla = (g: CariGirdi): CariGirdi => {
    if (!kim.yazabilir) at('yetki_yok')
    if (Object.keys(cariDogrula(g)).length > 0) at('gecersiz_kayit')
    return cariTemizle(g)
  }
  /** Başka firmanın ya da olmayan bir carinin kimliği gelirse hiçbir şey değişmez. */
  const isaretle = (idler: string[], silindi: boolean) => {
    if (!kim.yazabilir) at('yetki_yok')
    const d = oku()
    const liste = benimkiler(d)
    const hedefler = idler.map((id) => liste.find((c) => c.id === id) ?? at('yetki_yok'))
    for (const c of hedefler) c.silindi = silindi
    yaz(d)
  }
  return {
    liste: async () => structuredClone(benimkiler(oku())).sort(adaGore),
    ekle: async (g) => {
      const temiz = hazirla(g)
      const d = oku()
      const kayit: CariKaydi = { ...temiz, id: crypto.randomUUID(), silindi: false }
      benimkiler(d).push(kayit)
      yaz(d)
      return structuredClone(kayit)
    },
    guncelle: async (id, g) => {
      const temiz = hazirla(g)
      const d = oku()
      const eski = benimkiler(d).find((c) => c.id === id) ?? at('yetki_yok')
      Object.assign(eski, temiz)
      yaz(d)
      return structuredClone(eski)
    },
    sil: async (idler) => isaretle(idler, true),
    geriAl: async (idler) => isaretle(idler, false),
  }
}
