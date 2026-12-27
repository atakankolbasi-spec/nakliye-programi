export type CariTuru = 'musteri' | 'tedarikci' | 'ikisi'

export interface CariAdresi {
  /** "Fabrika", "Depo" gibi kısa bir ad. */
  baslik: string
  sehir: string
  adres: string
}

/** Formdan gelen cari bilgisi. */
export interface CariGirdi {
  tur: CariTuru
  unvan: string
  /** Listelerde görünen ad; boşsa ünvan görünür. */
  kisaAd: string
  vergiDairesi: string
  vergiNo: string
  yetkili: string
  telefon: string
  eposta: string
  sehir: string
  vadeGun: number
  not: string
  adresler: CariAdresi[]
}

export interface CariKaydi extends CariGirdi {
  id: string
  /** Silinmiş cari listeden kalkar ama kaybolmaz; geri alınabilir. */
  silindi: boolean
}

/** Cari kayıtlarına ulaşılan tek kapı. Bellek (test, örnek veri) ve Supabase aynı arayüzü uygular. */
export interface CariKaynagi {
  /** Firmanın bütün carileri (silinmişler dahil), görünen ada göre sıralı. */
  liste(): Promise<CariKaydi[]>
  ekle(g: CariGirdi): Promise<CariKaydi>
  guncelle(id: string, g: CariGirdi): Promise<CariKaydi>
  sil(idler: string[]): Promise<void>
  geriAl(idler: string[]): Promise<void>
}
