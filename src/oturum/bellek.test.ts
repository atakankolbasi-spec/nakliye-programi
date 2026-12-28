import { beforeEach, describe, expect, it } from 'vitest'
import { bellekOturum, type Depo } from './bellek'
import type { HataKodu, OturumKaynagi } from './tipler'

const depoYap = (): Depo => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}
const hata = async (p: Promise<unknown>): Promise<HataKodu | 'hata yok'> =>
  p.then(() => 'hata yok' as const, (e) => (e as { kod: HataKodu }).kod)

let depo: Depo
let gun: string
let o: OturumKaynagi
const ali = { adSoyad: 'Ali Aras', eposta: 'ali@aras.test', sifre: 'gizli-sifre', firmaAdi: 'Aras Nakliyat' }
const banu = { adSoyad: 'Banu Batum', eposta: 'banu@batum.test', sifre: 'gizli-sifre', firmaAdi: 'Batum Lojistik' }

beforeEach(() => {
  depo = depoYap()
  gun = '2026-12-27'
  o = bellekOturum(depo, () => gun)
})

describe('kayıt ve giriş', () => {
  it('kayıt firma kurar, kişi yönetici olur, 14 gün deneme başlar', async () => {
    const s = await o.kayit(ali)
    expect(s.kullanici).toMatchObject({ eposta: 'ali@aras.test', adSoyad: 'Ali Aras' })
    expect(s.firma).toMatchObject({ ad: 'Aras Nakliyat', durum: 'deneme', denemeBitis: '2027-01-10', adres: '', telefon: '' })
    expect(s.rol).toBe('yonetici')
    expect(await o.mevcut()).toEqual(s)
  })
  it('oturum depoda saklanır: yeni örnek aynı oturumu görür', async () => {
    const s = await o.kayit(ali)
    expect(await bellekOturum(depo, () => gun).mevcut()).toEqual(s)
  })
  it('aynı e-posta ikinci kez kaydolamaz (büyük-küçük harf ayırmadan)', async () => {
    await o.kayit(ali)
    await o.cikis()
    expect(await hata(o.kayit({ ...banu, eposta: ' ALI@aras.test ' }))).toBe('eposta_kayitli')
  })
  it('geçersiz e-posta, kısa şifre ve kısa ad reddedilir; hesap açılmaz', async () => {
    expect(await hata(o.kayit({ ...ali, eposta: 'ali' }))).toBe('gecersiz_eposta')
    expect(await hata(o.kayit({ ...ali, sifre: '1234567' }))).toBe('zayif_sifre')
    expect(await hata(o.kayit({ ...ali, firmaAdi: ' A ' }))).toBe('gecersiz_ad')
    expect(await hata(o.kayit({ ...ali, adSoyad: ' ' }))).toBe('gecersiz_ad')
    expect(await o.mevcut()).toBeNull()
    expect((await o.kayit(ali)).rol).toBe('yonetici')
  })
  it('çıkış ve doğru şifreyle giriş; yanlış şifre ve bilinmeyen e-posta aynı hatayı verir', async () => {
    await o.kayit(ali)
    await o.cikis()
    expect(await o.mevcut()).toBeNull()
    expect(await hata(o.giris('ali@aras.test', 'yanlis-sifre'))).toBe('gecersiz_giris')
    expect(await hata(o.giris('yok@aras.test', 'gizli-sifre'))).toBe('gecersiz_giris')
    expect((await o.giris(' Ali@Aras.test ', 'gizli-sifre')).firma?.ad).toBe('Aras Nakliyat')
  })
  it('şifre değişince eski şifre geçmez', async () => {
    await o.kayit(ali)
    expect(await hata(o.sifreDegistir('kisa'))).toBe('zayif_sifre')
    await o.sifreDegistir('yeni-gizli-sifre')
    await o.cikis()
    expect(await hata(o.giris(ali.eposta, ali.sifre))).toBe('gecersiz_giris')
    expect((await o.giris(ali.eposta, 'yeni-gizli-sifre')).rol).toBe('yonetici')
    expect(await hata((async () => (await o.cikis(), o.sifreDegistir('baska-sifre-1')))())).toBe('giris_gerekli')
  })
  it('firması olan ikinci firma kuramaz', async () => {
    await o.kayit(ali)
    expect(await hata(o.firmaKur('İkinci Firma', 'Ali Aras'))).toBe('zaten_uye')
  })
  it('şifre sıfırlama isteği e-postanın kayıtlı olup olmadığını belli etmez', async () => {
    await expect(o.sifreSifirlamaIste('yok@aras.test')).resolves.toBeUndefined()
  })
})

describe('davet', () => {
  it('davetle kayıt olan kişi o firmaya, davetteki rolle katılır', async () => {
    await o.kayit(ali)
    const d = await o.davetOlustur('operasyon')
    expect(d.kod.length).toBeGreaterThanOrEqual(32)
    expect(d.sonGecerlilik.slice(0, 10)).toBe('2027-01-03')
    await o.cikis()
    expect(await o.davetBilgisi(d.kod)).toEqual({ firmaAdi: 'Aras Nakliyat', rol: 'operasyon' })
    const s = await o.kayit({ adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test', sifre: 'gizli-sifre', davetKodu: d.kod })
    expect(s.firma?.ad).toBe('Aras Nakliyat')
    expect(s.rol).toBe('operasyon')
    expect((await o.uyeler()).map((u) => [u.adSoyad, u.rol])).toEqual([['Ali Aras', 'yonetici'], ['Ayşe Aras', 'operasyon']])
  })
  it('davet tek kullanımlıktır; kullanılınca bilgisi de boş döner', async () => {
    await o.kayit(ali)
    const d = await o.davetOlustur('goruntuleyici')
    await o.cikis()
    await o.kayit({ adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test', sifre: 'gizli-sifre', davetKodu: d.kod })
    await o.cikis()
    expect(await o.davetBilgisi(d.kod)).toBeNull()
    expect(await hata(o.kayit({ adSoyad: 'Cem Can', eposta: 'cem@can.test', sifre: 'gizli-sifre', davetKodu: d.kod }))).toBe('davet_gecersiz')
    expect(await hata(o.giris('cem@can.test', 'gizli-sifre'))).toBe('gecersiz_giris')
  })
  it('süresi dolan ve iptal edilen davet geçmez', async () => {
    await o.kayit(ali)
    const eski = await o.davetOlustur('operasyon')
    const iptal = await o.davetOlustur('operasyon')
    await o.davetIptal(iptal.kod)
    expect((await o.davetler()).map((d) => d.kod)).toEqual([eski.kod])
    gun = '2027-01-04'
    expect(await o.davetler()).toEqual([])
    await o.cikis()
    expect(await o.davetBilgisi(eski.kod)).toBeNull()
    expect(await o.davetBilgisi(iptal.kod)).toBeNull()
  })
  it('firması olan kullanıcı daveti kabul edemez; firmasız kullanıcı edebilir', async () => {
    await o.kayit(ali)
    const d = await o.davetOlustur('operasyon')
    await o.cikis()
    await o.kayit(banu)
    expect(await hata(o.davetKabul(d.kod, 'Banu Batum'))).toBe('zaten_uye')
  })
  it('yönetici olmayan davet üretemez, davetleri göremez', async () => {
    await o.kayit(ali)
    const d = await o.davetOlustur('operasyon')
    await o.davetOlustur('goruntuleyici')
    await o.cikis()
    await o.kayit({ adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test', sifre: 'gizli-sifre', davetKodu: d.kod })
    expect(await hata(o.davetOlustur('operasyon'))).toBe('yetki_yok')
    expect(await o.davetler()).toEqual([])
  })
})

describe('üye yönetimi', () => {
  const kur = async () => {
    const a = await o.kayit(ali)
    const d = await o.davetOlustur('operasyon')
    await o.cikis()
    const y = await o.kayit({ adSoyad: 'Ayşe Aras', eposta: 'ayse@aras.test', sifre: 'gizli-sifre', davetKodu: d.kod })
    await o.cikis()
    const b = await o.kayit(banu)
    await o.cikis()
    return { ali: a.kullanici.id, ayse: y.kullanici.id, banu: b.kullanici.id }
  }
  it('firma yöneticisiz kalamaz', async () => {
    const k = await kur()
    await o.giris(ali.eposta, ali.sifre)
    expect(await hata(o.rolDegistir(k.ali, 'operasyon'))).toBe('son_yonetici')
    expect(await hata(o.uyeCikar(k.ali))).toBe('son_yonetici')
    await o.rolDegistir(k.ayse, 'yonetici')
    await o.rolDegistir(k.ali, 'goruntuleyici')
    expect((await o.mevcut())?.rol).toBe('goruntuleyici')
  })
  it('başka firmanın üyesine dokunulamaz, üyeleri görülemez', async () => {
    const k = await kur()
    await o.giris(banu.eposta, banu.sifre)
    expect((await o.uyeler()).map((u) => u.eposta)).toEqual(['banu@batum.test'])
    expect(await hata(o.rolDegistir(k.ayse, 'goruntuleyici'))).toBe('yetki_yok')
    expect(await hata(o.uyeCikar(k.ayse))).toBe('yetki_yok')
  })
  it('yönetici belge başlığındaki adres ve telefonu yazar; başka firma görmez, operasyon ve girişsiz değiştiremez', async () => {
    await kur()
    await o.giris('ali@aras.test', 'gizli-sifre')
    const s = await o.firmaBilgisiGuncelle('  Ostim  OSB 12. Cad. No 4 Ankara ', ' 0312 555 01 01 ')
    expect(s.firma).toMatchObject({ ad: 'Aras Nakliyat', adres: 'Ostim OSB 12. Cad. No 4 Ankara', telefon: '0312 555 01 01' })
    expect((await o.mevcut())?.firma?.adres).toBe('Ostim OSB 12. Cad. No 4 Ankara')
    expect(await hata(o.firmaBilgisiGuncelle('a'.repeat(201), ''))).toBe('gecersiz_kayit')
    expect(await hata(o.firmaBilgisiGuncelle('', '1'.repeat(41)))).toBe('gecersiz_kayit')
    await o.cikis()
    expect(await hata(o.firmaBilgisiGuncelle('x', 'y'))).toBe('giris_gerekli')
    expect((await o.giris('ayse@aras.test', 'gizli-sifre')).firma?.adres).toBe('Ostim OSB 12. Cad. No 4 Ankara')
    expect(await hata(o.firmaBilgisiGuncelle('Ele geçirildi', ''))).toBe('yetki_yok')
    await o.cikis()
    expect((await o.giris('banu@batum.test', 'gizli-sifre')).firma).toMatchObject({ adres: '', telefon: '' })
    await o.firmaBilgisiGuncelle('', '')
    await o.cikis()
    expect((await o.giris('ali@aras.test', 'gizli-sifre')).firma?.telefon).toBe('0312 555 01 01')
  })
  it('operasyon rol değiştiremez, üye çıkaramaz', async () => {
    const k = await kur()
    await o.giris('ayse@aras.test', 'gizli-sifre')
    expect(await hata(o.rolDegistir(k.ayse, 'yonetici'))).toBe('yetki_yok')
    expect(await hata(o.uyeCikar(k.ali))).toBe('yetki_yok')
  })
  it('çıkarılan üye firmasız kalır ve yeni firma kurabilir', async () => {
    const k = await kur()
    await o.giris(ali.eposta, ali.sifre)
    await o.uyeCikar(k.ayse)
    expect((await o.uyeler()).length).toBe(1)
    await o.cikis()
    const s = await o.giris('ayse@aras.test', 'gizli-sifre')
    expect(s.firma).toBeNull()
    expect((await o.firmaKur('Ayşe Taşımacılık', 'Ayşe Aras')).rol).toBe('yonetici')
  })
  it('girişsiz üye listesi istenemez', async () => {
    expect(await hata(o.uyeler())).toBe('giris_gerekli')
  })
})
