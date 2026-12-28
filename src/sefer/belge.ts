import { ladelistNo, seferToplami, type SeferToplami } from './kural'
import type { SeferKaydi, YukKaydi } from './tipler'

/** Belgelerde kimlikler yerine yazılacak adlar. */
export interface BelgeAdlari {
  cari(id: string): string
  plaka(id: string): string
  surucu(id: string): string
}
export interface BelgeFirmasi {
  ad: string
  adres: string
  telefon: string
}
/** Belgeye yazılacak bir yük: boş bırakılan alanlar için makul karşılıklar doldurulmuştur. */
export interface BelgeYuku {
  yuk: YukKaydi
  sira: number
  /** Gönderici yazılmadıysa müşterinin ünvanı. */
  gonderici: string
  /** Ambalaj yazılmadıysa ve palet varsa "Palet". */
  ambalaj: string
}
export interface SeferBelgesi {
  ladelistNo: string
  /** İlk yükün yükleme tarihi (ISO gün). */
  tarih: string
  cekici: string
  dorse: string
  surucu: string
  /** Tedarikçi aracıyla taşınıyorsa tedarikçinin ünvanı; değilse boş. */
  altTasiyici: string
  guzergah: string
  yukler: BelgeYuku[]
  toplam: SeferToplami
}

/** Seferden Ladelist ve CMR'de yazılacak bilgileri çıkarır. */
export function seferBelgesi(s: SeferKaydi, adlar: BelgeAdlari, paletAdi: string): SeferBelgesi {
  const oz = s.aracKaynak === 'ozmal'
  const ilk = s.yukler[0]
  const son = s.yukler[s.yukler.length - 1]
  return {
    ladelistNo: ladelistNo(s.no),
    tarih: ilk?.yuklemeTarihi ?? '',
    cekici: oz ? adlar.plaka(s.cekiciId) : s.tedPlaka,
    dorse: oz && s.dorseId ? adlar.plaka(s.dorseId) : '',
    surucu: oz ? adlar.surucu(s.surucuId) : s.tedSurucu,
    altTasiyici: oz ? '' : adlar.cari(s.tedarikciId),
    guzergah: ilk && son ? `${ilk.yuklemeYeri} → ${son.teslimYeri}` : '',
    yukler: s.yukler.map((yuk, i) => ({
      yuk, sira: i + 1, gonderici: yuk.gonderici || adlar.cari(yuk.musteriId), ambalaj: yuk.ambalaj || (yuk.palet > 0 ? paletAdi : ''),
    })),
    toplam: seferToplami(s),
  }
}
