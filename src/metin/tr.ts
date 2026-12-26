import type { MasrafTuru, SeferDurumu, SeferTuru } from '../alan/tipler'

/** Ürün adı yalnızca burada yazılır. */
export const urunAdi = 'ÜRÜN ADI'

export const tr = {
  menu: {
    baslik: 'Ana menü',
    pano: 'Ana Pano',
    seferler: 'Seferler',
    cariler: 'Cariler',
    filo: 'Filo',
    suruculer: 'Sürücüler',
    raporlar: 'Raporlar',
    yakinda: 'yakında',
  },
  genel: {
    yukleniyor: 'Yükleniyor…',
    hata: 'Veri alınamadı. Sayfayı yenileyip tekrar deneyin.',
    veriYok: 'Bu dönemde veri yok',
    hazirlaniyor: 'Bu bölüm hazırlanıyor.',
    bulunamadi: 'Sayfa bulunamadı',
    bulunamadiAciklama: 'Aradığınız sayfa yok ya da taşınmış.',
    tumu: 'Tümü',
  },
  donem: { bugun: 'Bugün', hafta: 'Hafta', ay: 'Ay', yil: 'Yıl', etiket: 'Dönem' },
  pano: {
    gostergeler: 'Temel göstergeler',
    performans: 'Performans',
    guncelSeferler: 'Güncel seferler',
    gelir: 'Toplam Gelir',
    gider: 'Toplam Gider',
    kar: 'Net Kâr',
    kmGelir: 'Km Başına Gelir',
    oncekineGore: 'önceki döneme göre',
    karOrani: 'kâr oranı',
    sefer: 'sefer',
    gelirGider: 'Gelir ve Gider',
    gelirKisa: 'Gelir',
    giderKisa: 'Gider',
    milyonTl: 'mn ₺',
    guzergahlar: 'En Yoğun Güzergâhlar',
    giderDagilimi: 'Gider Dağılımı',
    musteriler: 'En Çok Çalışılan Müşteriler',
    tedarikciNavlunu: 'Tedarikçi navlunu',
  },
  seferler: {
    baslik: 'Seferler',
    ara: 'Sefer, plaka, müşteri ara…',
    bulunamadi: 'Sefer bulunamadı',
    yukVeMusteri: (yuk: number, musteri: number) => `${yuk} yük · ${musteri} müşteri`,
    teslim: 'Teslim',
    tedarikci: 'Tedarikçi',
    altBilgi: (toplam: number, bas: number, bit: number) => `${toplam} seferden ${bas}–${bit} arası gösteriliyor`,
    oncekiSayfa: 'Önceki sayfa',
    sonrakiSayfa: 'Sonraki sayfa',
    sutun: {
      sefer: 'Sefer', yukleme: 'Yükleme', guzergah: 'Güzergâh / Müşteri', arac: 'Araç',
      surucu: 'Sürücü', navlun: 'Navlun', kar: 'Kâr', durum: 'Durum',
    },
  },
  tur: { yurtici: 'Yurtiçi', yurtdisi: 'Yurtdışı', transit: 'Transit' } satisfies Record<SeferTuru, string>,
  durum: {
    planlandi: 'Planlandı', yuklendi: 'Yüklendi', yolda: 'Yolda', teslim_edildi: 'Teslim edildi',
    fatura_bekliyor: 'Fatura bekliyor', kapandi: 'Kapandı', iptal: 'İptal',
  } satisfies Record<SeferDurumu, string>,
  masraf: { yakit: 'Yakıt', yol: 'Yol / köprü', surucu: 'Sürücü', diger: 'Diğer' } satisfies Record<MasrafTuru, string>,
  aylar: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
}
