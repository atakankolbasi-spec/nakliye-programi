export type AracTuru = 'cekici' | 'dorse'
/** Kayıtta tutulan durum. "Seferde" burada yoktur; açık seferlerden hesaplanır. */
export type AracDurumu = 'musait' | 'bakimda'
/** Ekranda görünen durum. */
export type GorunenDurum = 'musait' | 'seferde' | 'bakimda'

/** Formdan gelen araç bilgisi. */
export interface AracGirdi {
  tur: AracTuru
  plaka: string
  marka: string
  model: string
  modelYili: number | null
  /** Yalnızca dorsede anlamlıdır: "Tenteli", "Frigorifik" gibi. */
  dorseTipi: string
  durum: AracDurumu
  not: string
}
export interface AracKaydi extends AracGirdi {
  id: string
  /** Silinmiş kayıt listeden kalkar ama kaybolmaz; geri alınabilir. */
  silindi: boolean
}

/** Formdan gelen sürücü bilgisi. */
export interface SurucuGirdi {
  ad: string
  telefon: string
  /** Kimlik bilgileri: yalnızca yönetici ve operasyon görür; görmeyen kişide boş gelir. */
  tcNo: string
  ehliyetNo: string
  not: string
}
export interface SurucuKaydi extends SurucuGirdi {
  id: string
  silindi: boolean
}

/** Kayıtlara ulaşılan tek kapı. Bellek (test, örnek veri) ve Supabase aynı arayüzü uygular. */
export interface KayitKaynagi<G, K> {
  /** Firmanın bütün kayıtları (silinmişler dahil), sıralı. */
  liste(): Promise<K[]>
  ekle(g: G): Promise<K>
  guncelle(id: string, g: G): Promise<K>
  sil(idler: string[]): Promise<void>
  geriAl(idler: string[]): Promise<void>
}
export type AracKaynagi = KayitKaynagi<AracGirdi, AracKaydi>
export type SurucuKaynagi = KayitKaynagi<SurucuGirdi, SurucuKaydi>

export interface FiloKimligi {
  firmaId: string
  /** Rol ve firma durumu yazmaya izin veriyor mu. */
  yazabilir: boolean
  /** Sürücülerin kimlik ve ehliyet numarasını görebilir mi (yönetici ve operasyon). */
  kimlikGorur: boolean
}
