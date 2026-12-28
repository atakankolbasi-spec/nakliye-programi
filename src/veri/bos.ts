import { tr } from '../metin/tr'
import type { Oturum } from '../oturum/tipler'
import { yerelBugun } from '../oturum/yetki'
import type { VeriKaynagi } from './kaynak'

/** Giriş yapmış firmanın veri kaynağı. Kayıt ekranları eklenene dek listeler boştur. */
export function bosKaynak(oturum: Oturum): VeriKaynagi {
  return {
    bugun: yerelBugun,
    firma: async () => ({
      ad: oturum.firma?.ad ?? '',
      adres: oturum.firma?.adres ?? '',
      telefon: oturum.firma?.telefon ?? '',
      kullanici: oturum.kullanici.adSoyad,
      rol: oturum.rol ? tr.rol[oturum.rol] : '',
    }),
    cariler: async () => [],
    araclar: async () => [],
    suruculer: async () => [],
    seferler: async () => ({ satirlar: [], toplam: 0 }),
    durumSayilari: async () => ({}),
  }
}
