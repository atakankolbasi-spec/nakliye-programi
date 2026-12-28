import type { Arac, Cari, Donem, Sefer, SeferDurumu, SeferTuru, Surucu } from '../alan/tipler'

export interface SeferFiltre {
  donem?: Donem
  tur?: SeferTuru
  durum?: SeferDurumu
  ara?: string
  /** 1'den başlar. */
  sayfa?: number
  sayfaBoyu?: number
}
export interface Sayfa<T> {
  satirlar: T[]
  toplam: number
}
export interface FirmaBilgisi {
  ad: string
  kullanici: string
  rol: string
  /** Belge başlığı için; boş olabilir. */
  adres?: string
  telefon?: string
}

/** Ekranların veriye ulaştığı tek kapı. Demo ve Supabase aynı arayüzü uygular. */
export interface VeriKaynagi {
  /** Bugünün tarihi (ISO gün). Dönem hesapları bunu kullanır. */
  bugun(): string
  firma(): Promise<FirmaBilgisi>
  cariler(): Promise<Cari[]>
  araclar(): Promise<Arac[]>
  suruculer(): Promise<Surucu[]>
  /** Yükleme tarihine göre yeniden eskiye. sayfaBoyu verilmezse 8; 0 verilirse tümü. */
  seferler(f?: SeferFiltre): Promise<Sayfa<Sefer>>
  /** Durum filtresi dışındaki filtrelerle, duruma göre sefer adetleri. */
  durumSayilari(f?: SeferFiltre): Promise<Partial<Record<SeferDurumu, number>>>
}
