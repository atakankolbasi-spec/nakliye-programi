import {
  OturumHatasi,
  type Davet,
  type Firma,
  type HataKodu,
  type KayitBilgisi,
  type Oturum,
  type OturumKaynagi,
  type Rol,
  type Uye,
} from './tipler'
import { adGecerli, epostaGecerli, epostaSade, gunEkle, sifreGecerli, yerelBugun, firmaBilgisiTemizle } from './yetki'

/** localStorage'ın kullandığımız kısmı. */
export type Depo = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

interface Durum {
  kullanicilar: { id: string; eposta: string; sifre: string; adSoyad: string }[]
  firmalar: Firma[]
  uyeler: { firmaId: string; kullaniciId: string; rol: Rol; adSoyad: string }[]
  davetler: { kod: string; firmaId: string; rol: Rol; sonGun: string; kullanildi: boolean; iptal: boolean }[]
  aktif: string | null
}
const ANAHTAR = 'nakliye-bellek-v1'
const bos = (): Durum => ({ kullanicilar: [], firmalar: [], uyeler: [], davetler: [], aktif: null })
const kimlik = (): string => crypto.randomUUID()
const at = (kod: HataKodu): never => {
  throw new OturumHatasi(kod)
}

/**
 * Sunucusuz oturum: testler ve geliştirme içindir, gerçek kullanıcı verisi için değildir.
 * Veritabanındaki kuralların aynısını uygular ve aynı hata kodlarını verir.
 */
export function bellekOturum(depo?: Depo, bugun: () => string = yerelBugun): OturumKaynagi {
  let bellek = bos()
  const oku = (): Durum => {
    if (!depo) return structuredClone(bellek)
    try {
      const ham = depo.getItem(ANAHTAR)
      return ham ? (JSON.parse(ham) as Durum) : bos()
    } catch {
      return bos()
    }
  }
  const yaz = (d: Durum) => {
    bellek = d
    depo?.setItem(ANAHTAR, JSON.stringify(d))
  }

  const oturum = (d: Durum): Oturum | null => {
    const k = d.kullanicilar.find((x) => x.id === d.aktif)
    if (!k) return null
    const u = d.uyeler.find((x) => x.kullaniciId === k.id)
    const ham = u ? (d.firmalar.find((f) => f.id === u.firmaId) ?? null) : null
    // Eski sürümde kaydedilmiş firmada adres ve telefon yoktur.
    const firma = ham ? { ...ham, adres: ham.adres ?? '', telefon: ham.telefon ?? '' } : null
    return {
      kullanici: { id: k.id, eposta: k.eposta, adSoyad: u?.adSoyad ?? k.adSoyad },
      firma,
      rol: firma && u ? u.rol : null,
    }
  }
  /** Giriş yapmış kullanıcının üyeliği; giriş yoksa hata. */
  const ben = (d: Durum) => {
    const s = oturum(d) ?? at('giris_gerekli')
    return { id: s.kullanici.id, firmaId: s.firma?.id ?? null, rol: s.rol }
  }
  const yonetici = (d: Durum) => {
    const b = ben(d)
    if (!b.firmaId || b.rol !== 'yonetici') at('yetki_yok')
    return { id: b.id, firmaId: b.firmaId as string }
  }
  const davetGecerli = (d: Durum, kod: string) => {
    const dv = d.davetler.find((x) => x.kod === kod)
    return dv && !dv.iptal && !dv.kullanildi && dv.sonGun >= bugun() ? dv : null
  }
  const firmaEkle = (d: Durum, kullaniciId: string, firmaAdi: string, adSoyad: string) => {
    if (!adGecerli(firmaAdi) || !adGecerli(adSoyad)) at('gecersiz_ad')
    if (d.uyeler.some((u) => u.kullaniciId === kullaniciId)) at('zaten_uye')
    const firma: Firma = { id: kimlik(), ad: firmaAdi.trim(), durum: 'deneme', denemeBitis: gunEkle(bugun(), 14), adres: '', telefon: '' }
    d.firmalar.push(firma)
    d.uyeler.push({ firmaId: firma.id, kullaniciId, rol: 'yonetici', adSoyad: adSoyad.trim() })
  }
  const daveteKat = (d: Durum, kullaniciId: string, kod: string, adSoyad: string) => {
    if (!adGecerli(adSoyad)) at('gecersiz_ad')
    if (d.uyeler.some((u) => u.kullaniciId === kullaniciId)) at('zaten_uye')
    const dv = davetGecerli(d, kod) ?? at('davet_gecersiz')
    d.uyeler.push({ firmaId: dv.firmaId, kullaniciId, rol: dv.rol, adSoyad: adSoyad.trim() })
    dv.kullanildi = true
  }
  /** Firma yöneticisiz kalmasın: hedef dışında yönetici var mı. */
  const baskaYoneticiVar = (d: Durum, firmaId: string, haric: string) =>
    d.uyeler.some((u) => u.firmaId === firmaId && u.rol === 'yonetici' && u.kullaniciId !== haric)
  const hedefUye = (d: Durum, firmaId: string, kullaniciId: string) =>
    d.uyeler.find((u) => u.firmaId === firmaId && u.kullaniciId === kullaniciId) ?? at('yetki_yok')

  return {
    async mevcut() {
      return oturum(oku())
    },
    async kayit(g: KayitBilgisi) {
      const d = oku()
      const eposta = epostaSade(g.eposta)
      if (!epostaGecerli(eposta)) at('gecersiz_eposta')
      if (!sifreGecerli(g.sifre)) at('zayif_sifre')
      if (!adGecerli(g.adSoyad)) at('gecersiz_ad')
      if (d.kullanicilar.some((k) => k.eposta === eposta)) at('eposta_kayitli')
      const id = kimlik()
      d.kullanicilar.push({ id, eposta, sifre: g.sifre, adSoyad: g.adSoyad.trim() })
      if (g.davetKodu) daveteKat(d, id, g.davetKodu, g.adSoyad)
      else if (g.firmaAdi !== undefined) firmaEkle(d, id, g.firmaAdi, g.adSoyad)
      d.aktif = id
      yaz(d)
      return oturum(d) as Oturum
    },
    async giris(eposta, sifre) {
      const d = oku()
      const k = d.kullanicilar.find((x) => x.eposta === epostaSade(eposta) && x.sifre === sifre) ?? at('gecersiz_giris')
      d.aktif = k.id
      yaz(d)
      return oturum(d) as Oturum
    },
    async cikis() {
      const d = oku()
      d.aktif = null
      yaz(d)
    },
    async sifreSifirlamaIste() {
      // Bellek modunda e-posta gönderilmez; gerçek uygulamadaki gibi sessizce biter.
    },
    async sifreDegistir(yeni) {
      const d = oku()
      const b = ben(d)
      if (!sifreGecerli(yeni)) at('zayif_sifre')
      const k = d.kullanicilar.find((x) => x.id === b.id)
      if (k) k.sifre = yeni
      yaz(d)
    },
    async firmaKur(firmaAdi, adSoyad) {
      const d = oku()
      firmaEkle(d, ben(d).id, firmaAdi, adSoyad)
      yaz(d)
      return oturum(d) as Oturum
    },
    async firmaBilgisiGuncelle(adres, telefon) {
      const d = oku()
      const y = yonetici(d)
      const temiz = firmaBilgisiTemizle(adres, telefon) ?? at('gecersiz_kayit')
      Object.assign(d.firmalar.find((f) => f.id === y.firmaId) ?? at('yetki_yok'), temiz)
      yaz(d)
      return oturum(d) as Oturum
    },
    async uyeler(): Promise<Uye[]> {
      const d = oku()
      const b = ben(d)
      return d.uyeler
        .filter((u) => u.firmaId === b.firmaId)
        .map((u) => ({
          kullaniciId: u.kullaniciId,
          adSoyad: u.adSoyad,
          eposta: d.kullanicilar.find((k) => k.id === u.kullaniciId)?.eposta ?? '',
          rol: u.rol,
        }))
    },
    async rolDegistir(kullaniciId, rol) {
      const d = oku()
      const y = yonetici(d)
      const u = hedefUye(d, y.firmaId, kullaniciId)
      if (rol !== 'yonetici' && !baskaYoneticiVar(d, y.firmaId, kullaniciId)) at('son_yonetici')
      u.rol = rol
      yaz(d)
    },
    async uyeCikar(kullaniciId) {
      const d = oku()
      const y = yonetici(d)
      hedefUye(d, y.firmaId, kullaniciId)
      if (!baskaYoneticiVar(d, y.firmaId, kullaniciId)) at('son_yonetici')
      d.uyeler = d.uyeler.filter((u) => !(u.firmaId === y.firmaId && u.kullaniciId === kullaniciId))
      yaz(d)
    },
    async davetler(): Promise<Davet[]> {
      const d = oku()
      const b = ben(d)
      if (!b.firmaId || b.rol !== 'yonetici') return []
      return d.davetler
        .filter((x) => x.firmaId === b.firmaId && davetGecerli(d, x.kod))
        .map((x) => ({ kod: x.kod, rol: x.rol, sonGecerlilik: `${x.sonGun}T23:59:59.000Z` }))
    },
    async davetOlustur(rol) {
      const d = oku()
      const y = yonetici(d)
      const dv = { kod: (kimlik() + kimlik()).replaceAll('-', ''), firmaId: y.firmaId, rol, sonGun: gunEkle(bugun(), 7), kullanildi: false, iptal: false }
      d.davetler.push(dv)
      yaz(d)
      return { kod: dv.kod, rol, sonGecerlilik: `${dv.sonGun}T23:59:59.000Z` }
    },
    async davetIptal(kod) {
      const d = oku()
      const y = yonetici(d)
      const dv = d.davetler.find((x) => x.kod === kod && x.firmaId === y.firmaId && !x.kullanildi) ?? at('davet_gecersiz')
      dv.iptal = true
      yaz(d)
    },
    async davetBilgisi(kod) {
      const d = oku()
      const dv = davetGecerli(d, kod)
      const firma = dv && d.firmalar.find((f) => f.id === dv.firmaId)
      return dv && firma ? { firmaAdi: firma.ad, rol: dv.rol } : null
    },
    async davetKabul(kod, adSoyad) {
      const d = oku()
      daveteKat(d, ben(d).id, kod, adSoyad)
      yaz(d)
      return oturum(d) as Oturum
    },
  }
}
