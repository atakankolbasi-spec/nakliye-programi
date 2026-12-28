export type ParaBirimi = 'TRY' | 'EUR' | 'USD'
export type SeferTuru = 'yurtici' | 'yurtdisi' | 'transit'
export type SeferDurumu =
  | 'planlandi'
  | 'yuklendi'
  | 'yolda'
  | 'teslim_edildi'
  | 'fatura_bekliyor'
  | 'kapandi'
  | 'iptal'
export type MasrafTuru = 'yakit' | 'yol' | 'surucu' | 'diger'

export interface Cari {
  id: string
  ad: string
  tur: 'musteri' | 'tedarikci' | 'ikisi'
}
export interface Arac {
  id: string
  plaka: string
  tur: 'cekici' | 'dorse'
  durum: 'musait' | 'seferde' | 'bakimda'
}
export interface Surucu {
  id: string
  ad: string
}
export interface Yuk {
  id: string
  musteriId: string
  yuklemeYeri: string
  /** ISO gün: YYYY-AA-GG */
  yuklemeTarihi: string
  teslimYeri: string
  teslimTarihi: string
  navlun: number
  vadeGun: number
  /** Yükün ölçüleri; eski örnek kayıtlarda yoktur. */
  palet?: number
  kg?: number
  m3?: number
  ldm?: number
}
export interface Masraf {
  tur: MasrafTuru
  tutar: number
}
export type SeferAraci =
  | { kaynak: 'ozmal'; cekiciId: string; dorseId?: string; surucuId: string }
  | { kaynak: 'tedarikci'; tedarikciId: string; plaka: string; surucuAdi: string; alisNavlunu: number }

export interface Sefer {
  id: string
  no: string
  tur: SeferTuru
  durum: SeferDurumu
  paraBirimi: ParaBirimi
  /** 1 birim paraBirimi kaç TL. TRY için 1. */
  kur: number
  km?: number
  yukler: Yuk[]
  masraflar: Masraf[]
  arac: SeferAraci
}
/** ISO gün; iki uç da dahil. */
export interface Donem {
  bas: string
  bit: string
}
