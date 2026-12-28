export type Rol = 'yonetici' | 'operasyon' | 'goruntuleyici'
export type FirmaDurumu = 'deneme' | 'etkin' | 'durduruldu'

export interface Kullanici {
  id: string
  eposta: string
  adSoyad: string
}
export interface Firma {
  id: string
  ad: string
  durum: FirmaDurumu
  /** ISO gün; bu gün dahil yazılabilir. */
  denemeBitis: string
  /** Belge başlığında yazılır; boş olabilir. */
  adres: string
  telefon: string
}
export interface Oturum {
  kullanici: Kullanici
  /** Giriş yapmış ama henüz bir firmaya bağlı olmayan kullanıcıda boştur. */
  firma: Firma | null
  rol: Rol | null
}
export interface Uye {
  kullaniciId: string
  adSoyad: string
  eposta: string
  rol: Rol
}
export interface Davet {
  kod: string
  rol: Rol
  /** ISO zaman. */
  sonGecerlilik: string
}
export interface KayitBilgisi {
  adSoyad: string
  eposta: string
  sifre: string
  /** Yeni firma kurarak kayıt. */
  firmaAdi?: string
  /** Davet linkiyle kayıt. */
  davetKodu?: string
}

export type HataKodu =
  | 'gecersiz_giris'
  | 'eposta_kayitli'
  | 'gecersiz_eposta'
  | 'zayif_sifre'
  | 'eposta_onayi'
  | 'giris_gerekli'
  | 'zaten_uye'
  | 'davet_gecersiz'
  | 'yetki_yok'
  | 'son_yonetici'
  | 'gecersiz_ad'
  | 'gecersiz_kayit'
  | 'plaka_kayitli'
  | 'cok_deneme'
  | 'baglanti'

export class OturumHatasi extends Error {
  constructor(public readonly kod: HataKodu) {
    super(kod)
    this.name = 'OturumHatasi'
  }
}

/** Ekranların oturuma ulaştığı tek kapı. Bellek ve Supabase aynı arayüzü uygular. */
export interface OturumKaynagi {
  mevcut(): Promise<Oturum | null>
  kayit(g: KayitBilgisi): Promise<Oturum>
  giris(eposta: string, sifre: string): Promise<Oturum>
  cikis(): Promise<void>
  sifreSifirlamaIste(eposta: string): Promise<void>
  sifreDegistir(yeni: string): Promise<void>
  firmaKur(firmaAdi: string, adSoyad: string): Promise<Oturum>
  /** Belge başlığındaki adres ve telefon. Yalnızca yönetici değiştirir. */
  firmaBilgisiGuncelle(adres: string, telefon: string): Promise<Oturum>
  uyeler(): Promise<Uye[]>
  rolDegistir(kullaniciId: string, rol: Rol): Promise<void>
  uyeCikar(kullaniciId: string): Promise<void>
  davetler(): Promise<Davet[]>
  davetOlustur(rol: Rol): Promise<Davet>
  davetIptal(kod: string): Promise<void>
  davetBilgisi(kod: string): Promise<{ firmaAdi: string; rol: Rol } | null>
  davetKabul(kod: string, adSoyad: string): Promise<Oturum>
}
