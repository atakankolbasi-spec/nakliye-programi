import type { ParaBirimi, SeferDurumu, SeferTuru } from '../alan/tipler'

/** Seferin içindeki bir yük (bir müşterinin malı). */
export interface YukGirdi {
  /** Kayıtlı yükün kimliği; yeni eklenen yükte yoktur. */
  id?: string
  musteriId: string
  yuklemeYeri: string
  /** ISO gün: YYYY-AA-GG */
  yuklemeTarihi: string
  teslimYeri: string
  teslimTarihi: string
  navlun: number
  vadeGun: number
  palet: number
  kg: number
  m3: number
  /** Dorsede kapladığı uzunluk, metre. */
  ldm: number
  /** Belgelerde (CMR, Ladelist) yazılacak gönderici, alıcı ve malın cinsi; boş olabilir. */
  gonderici: string
  alici: string
  malCinsi: string
  /** Belgede adın altına yazılan adresler ve CMR'deki ambalaj türü (Palet, Koli…); boş olabilir. */
  gondericiAdres: string
  aliciAdres: string
  ambalaj: string
}
export interface SeferMasrafi {
  yakit: number
  yol: number
  surucu: number
  diger: number
}
/** Formdan gelen sefer bilgisi. Kullanılmayan kimlik alanları boş metindir. */
export interface SeferGirdi {
  tur: SeferTuru
  durum: SeferDurumu
  paraBirimi: ParaBirimi
  /** 1 birim para kaç TL. TL için 1. */
  kur: number
  km: number | null
  aracKaynak: 'ozmal' | 'tedarikci'
  cekiciId: string
  dorseId: string
  surucuId: string
  tedarikciId: string
  tedPlaka: string
  tedSurucu: string
  alisNavlunu: number
  masraf: SeferMasrafi
  not: string
  yukler: YukGirdi[]
}
export interface YukKaydi extends YukGirdi {
  id: string
  /** Firmaya özel CMR numarası: CMR-0001… Yük eklenirken verilir, değişmez. */
  cmrNo: string
  /** Kaydedilmiş boşaltma sırası (1 ilk iner); sıra hiç kaydedilmediyse null. */
  bosaltma: number | null
}
export interface SeferKaydi extends SeferGirdi {
  id: string
  /** Firmaya özel sıra numarası: SF-1001, SF-1002… Kayıt sırasında verilir, değişmez. */
  no: string
  silindi: boolean
  yukler: YukKaydi[]
}

/** Sefer kayıtlarına ulaşılan tek kapı. Bellek (test, örnek veri) ve Supabase aynı arayüzü uygular. */
export interface SeferKaynagi {
  /** Firmanın bütün seferleri (silinmişler dahil). */
  liste(): Promise<SeferKaydi[]>
  ekle(g: SeferGirdi): Promise<SeferKaydi>
  guncelle(id: string, g: SeferGirdi): Promise<SeferKaydi>
  durumDegistir(id: string, durum: SeferDurumu): Promise<void>
  sil(idler: string[]): Promise<void>
  geriAl(idler: string[]): Promise<void>
  /** Seferin yüklerinin boşaltma sırasını kaydeder: kimlikler ilk inecekten son inecek yüke doğru, seferin bütün yükleri. */
  bosaltmaSirala(seferId: string, yukIdler: string[]): Promise<void>
}
