import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { bosCari } from '../src/cari/kural'
import { supabaseCariler } from '../src/cari/supabase'
import { bosArac, bosSurucu } from '../src/filo/kural'
import { supabaseAraclar, supabaseSuruculer } from '../src/filo/supabase'
import { supabaseOturum } from '../src/oturum/supabase'
import type { HataKodu } from '../src/oturum/tipler'

// Gerçek projede uçtan uca: kayıt, firma ayrımı, davet, yetkiler. Deneme hesapları açar.
const ayar = Object.fromEntries(
  readFileSync('.env.production', 'utf8').split('\n').filter((s) => s.includes('=') && !s.startsWith('#')).map((s) => [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1).trim()]),
)
const URL = ayar.VITE_SUPABASE_URL
const ANAHTAR = ayar.VITE_SUPABASE_KEY
const ek = Date.now().toString(36)
const adres = (kim: string) => `duman-${ek}-${kim}@${process.env.DUMAN_ALAN ?? 'example.com'}`
const sifre = `Duman-${ek}-sifre`
const hata = async (p: PromiseLike<unknown>): Promise<HataKodu | 'hata yok'> =>
  Promise.resolve(p).then(() => 'hata yok' as const, (e) => (e as { kod: HataKodu }).kod)

describe('gerçek Supabase projesi', () => {
  const [sbA, sbB, sbC] = [createClient(URL, ANAHTAR), createClient(URL, ANAHTAR), createClient(URL, ANAHTAR)]
  const a = supabaseOturum(URL, ANAHTAR, sbA)
  const b = supabaseOturum(URL, ANAHTAR, sbB)
  const c = supabaseOturum(URL, ANAHTAR, sbC)
  const [cariA, cariB, cariC] = [supabaseCariler(sbA), supabaseCariler(sbB), supabaseCariler(sbC)]
  let davetKodu = ''
  let cKimlik = ''

  it('girişsiz kimse tabloları okuyamaz, işlev çağıramaz', async () => {
    const ham = createClient(URL, ANAHTAR)
    for (const tablo of ['firmalar', 'firma_uyeleri', 'davetler']) {
      const { data, error } = await ham.from(tablo).select('*')
      expect(error !== null || (data ?? []).length === 0, tablo).toBe(true)
    }
    expect((await ham.rpc('firma_olustur', { p_firma_adi: 'Sahte Firma', p_ad_soyad: 'Sahte Kişi' })).error).not.toBeNull()
    expect((await ham.rpc('davet_bilgisi', { p_kod: 'yok' })).data).toEqual([])
  })

  it('kayıt firma kurar: yönetici, 14 gün deneme', async () => {
    const s = await a.kayit({ adSoyad: 'Duman A', firmaAdi: `Duman A ${ek}`, eposta: adres('a'), sifre })
    expect(s.rol).toBe('yonetici')
    expect(s.firma?.durum).toBe('deneme')
    const gun = Math.round((Date.parse(s.firma!.denemeBitis) - Date.now()) / 86_400_000)
    expect(gun).toBeGreaterThanOrEqual(13)
    expect(gun).toBeLessThanOrEqual(14)
    expect(await hata(a.firmaKur('İkinci Firma', 'Duman A'))).toBe('zaten_uye')
  })

  it('aynı e-posta ikinci kez kaydolamaz; yanlış şifre girmez', async () => {
    expect(await hata(c.kayit({ adSoyad: 'Duman X', firmaAdi: 'Duman X', eposta: adres('a'), sifre }))).toBe('eposta_kayitli')
    expect(await hata(c.giris(adres('a'), 'yanlis-sifre-123'))).toBe('gecersiz_giris')
  })

  it('iki firma birbirini görmez', async () => {
    await b.kayit({ adSoyad: 'Duman B', firmaAdi: `Duman B ${ek}`, eposta: adres('b'), sifre })
    expect((await a.uyeler()).map((u) => u.eposta)).toEqual([adres('a')])
    expect((await b.uyeler()).map((u) => u.eposta)).toEqual([adres('b')])
  })

  it('davet: üret, bilgi, kabul, tek kullanım', async () => {
    const d = await a.davetOlustur('operasyon')
    davetKodu = d.kod
    expect((await a.davetler()).map((x) => x.kod)).toContain(d.kod)
    expect(await b.davetler()).toEqual([])
    expect(await hata(b.davetIptal(d.kod))).toBe('davet_gecersiz')
    expect(await hata(b.davetKabul(d.kod, 'Duman B'))).toBe('zaten_uye')
    expect((await c.davetBilgisi(d.kod))?.rol).toBe('operasyon')
    const s = await c.kayit({ adSoyad: 'Duman C', eposta: adres('c'), sifre, davetKodu: d.kod })
    cKimlik = s.kullanici.id
    expect(s.rol).toBe('operasyon')
    expect(s.firma?.ad).toBe(`Duman A ${ek}`)
    expect((await a.uyeler()).length).toBe(2)
    expect(await c.davetBilgisi(d.kod)).toBeNull()
  })

  it('yetkiler: operasyon ve başka firmanın yöneticisi üyeleri yönetemez; firma yöneticisiz kalmaz', async () => {
    expect(await hata(c.davetOlustur('operasyon'))).toBe('yetki_yok')
    expect(await hata(c.rolDegistir(cKimlik, 'yonetici'))).toBe('yetki_yok')
    expect(await hata(b.rolDegistir(cKimlik, 'goruntuleyici'))).toBe('yetki_yok')
    expect(await hata(b.uyeCikar(cKimlik))).toBe('yetki_yok')
    const aKimlik = (await a.mevcut())!.kullanici.id
    expect(await hata(a.rolDegistir(aKimlik, 'operasyon'))).toBe('son_yonetici')
    await a.rolDegistir(cKimlik, 'goruntuleyici')
    expect((await c.mevcut())?.rol).toBe('goruntuleyici')
  })

  // 0002_cariler.sql uygulanmadan bu adım geçmez.
  it('cariler: firma ayrımı, roller, kalıcı silme yok', async () => {
    const yeni = await cariA.ekle({ ...bosCari(), unvan: `Duman Cari ${ek}`, vadeGun: 45, adresler: [{ baslik: 'Depo', sehir: 'Bursa', adres: 'Deneme Cad.' }] })
    expect(yeni).toMatchObject({ unvan: `Duman Cari ${ek}`, vadeGun: 45, silindi: false })
    expect((await cariA.liste()).map((x) => x.id)).toContain(yeni.id)
    // Başka firma görmez, değiştiremez, silemez.
    expect((await cariB.liste()).map((x) => x.id)).not.toContain(yeni.id)
    expect(await hata(cariB.guncelle(yeni.id, { ...bosCari(), unvan: 'Ele Geçirildi' }))).toBe('yetki_yok')
    expect(await hata(cariB.sil([yeni.id]))).toBe('yetki_yok')
    // Girişsiz kimse okuyamaz.
    const ham = await createClient(URL, ANAHTAR).from('cariler').select('id')
    expect(ham.error !== null || (ham.data ?? []).length === 0).toBe(true)
    // Operasyon yazar; görüntüleyici okur ama yazamaz.
    await a.rolDegistir(cKimlik, 'operasyon')
    expect((await cariC.guncelle(yeni.id, { ...bosCari(), unvan: `Duman Cari ${ek}`, vadeGun: 60 })).vadeGun).toBe(60)
    await a.rolDegistir(cKimlik, 'goruntuleyici')
    expect((await cariC.liste()).map((x) => x.id)).toContain(yeni.id)
    expect(await hata(cariC.ekle({ ...bosCari(), unvan: 'Yetkisiz Cari' }))).toBe('yetki_yok')
    expect(await hata(cariC.guncelle(yeni.id, { ...bosCari(), unvan: 'Yetkisiz' }))).toBe('yetki_yok')
    expect(await hata(cariC.sil([yeni.id]))).toBe('yetki_yok')
    await a.rolDegistir(cKimlik, 'operasyon')
    // Firma elle seçilemez, kalıcı silinemez.
    expect((await sbA.from('cariler').insert({ tur: 'musteri', unvan: 'Firma Denemesi', firma_id: '00000000-0000-0000-0000-000000000000' })).error).not.toBeNull()
    await sbA.from('cariler').delete().eq('id', yeni.id)
    expect((await cariA.liste()).find((x) => x.id === yeni.id)).toMatchObject({ unvan: `Duman Cari ${ek}`, vadeGun: 60 })
    // Sil ve geri al.
    await cariA.sil([yeni.id])
    expect((await cariA.liste()).find((x) => x.id === yeni.id)?.silindi).toBe(true)
    await cariA.geriAl([yeni.id])
    expect((await cariA.liste()).find((x) => x.id === yeni.id)?.silindi).toBe(false)
  })

  // 0003_filo_suruculer.sql uygulanmadan bu adım geçmez. Başta C operasyondur.
  it('filo ve sürücüler: firma ayrımı, roller, plaka tekliği, kimlik gizliliği', async () => {
    const [aracA, aracB, aracC] = [supabaseAraclar(sbA), supabaseAraclar(sbB), supabaseAraclar(sbC)]
    const plaka = `DMN ${ek}`.slice(0, 20)
    const arac = await aracA.ekle({ ...bosArac(), plaka, marka: 'Duman' })
    expect(arac).toMatchObject({ durum: 'musait', silindi: false })
    expect((await aracA.liste()).map((x) => x.id)).toContain(arac.id)
    // Aynı plaka aynı firmada ikinci kez olmaz; başka firmada olur.
    expect(await hata(aracA.ekle({ ...bosArac(), plaka: plaka.toLowerCase(), tur: 'dorse' }))).toBe('plaka_kayitli')
    const baska = await aracB.ekle({ ...bosArac(), plaka })
    expect((await aracB.liste()).map((x) => x.id)).not.toContain(arac.id)
    expect(await hata(aracB.guncelle(arac.id, { ...bosArac(), plaka: 'ELE 1' }))).toBe('yetki_yok')
    expect(await hata(aracB.sil([arac.id]))).toBe('yetki_yok')
    expect((await aracC.guncelle(arac.id, { ...bosArac(), plaka, durum: 'bakimda' })).durum).toBe('bakimda')
    expect((await sbA.from('araclar').insert({ tur: 'cekici', plaka: 'FRM 1', firma_id: '00000000-0000-0000-0000-000000000000' })).error).not.toBeNull()
    await sbA.from('araclar').delete().eq('id', arac.id)
    expect((await aracA.liste()).find((x) => x.id === arac.id)?.durum).toBe('bakimda')
    expect((await createClient(URL, ANAHTAR).from('araclar').select('id')).data ?? []).toEqual([])

    const surucu = await supabaseSuruculer(sbA, true).ekle({ ...bosSurucu(), ad: `Duman Sürücü ${ek}`, tcNo: '10000000146', ehliyetNo: 'E-1' })
    expect((await supabaseSuruculer(sbC, true).liste()).find((x) => x.id === surucu.id)).toMatchObject({ tcNo: '10000000146', ehliyetNo: 'E-1' })
    expect((await supabaseSuruculer(sbB, true).liste()).map((x) => x.id)).not.toContain(surucu.id)
    expect(await hata(supabaseSuruculer(sbB, true).guncelle(surucu.id, { ...bosSurucu(), ad: 'Ele Geçirildi' }))).toBe('yetki_yok')
    // Kimlik alanları tablodan doğrudan okunamaz; başka firma işlevden de alamaz.
    expect((await sbA.from('suruculer').select('tc_no')).error).not.toBeNull()
    expect((await sbA.from('suruculer').select('*')).error).not.toBeNull()
    expect(((await sbB.rpc('surucu_kimlikleri')).data as { id: string }[]).map((x) => x.id)).not.toContain(surucu.id)
    expect((await createClient(URL, ANAHTAR).rpc('surucu_kimlikleri')).error).not.toBeNull()

    // Görüntüleyici: okur, kimliği göremez, yazamaz.
    await a.rolDegistir(cKimlik, 'goruntuleyici')
    expect((await aracC.liste()).map((x) => x.id)).toContain(arac.id)
    expect(await hata(aracC.ekle({ ...bosArac(), plaka: 'YTK 1' }))).toBe('yetki_yok')
    expect(await hata(aracC.sil([arac.id]))).toBe('yetki_yok')
    expect((await supabaseSuruculer(sbC, false).liste()).find((x) => x.id === surucu.id)).toMatchObject({ ad: `Duman Sürücü ${ek}`, tcNo: '', ehliyetNo: '' })
    expect(((await sbC.rpc('surucu_kimlikleri')).data ?? []) as unknown[]).toEqual([])
    expect((await sbC.from('suruculer').select('tc_no')).error).not.toBeNull()
    expect(await hata(supabaseSuruculer(sbC, true).guncelle(surucu.id, { ...bosSurucu(), ad: 'Yetkisiz', tcNo: '10000000078' }))).toBe('yetki_yok')
    expect((await supabaseSuruculer(sbA, true).liste()).find((x) => x.id === surucu.id)).toMatchObject({ ad: `Duman Sürücü ${ek}`, tcNo: '10000000146' })
    await a.rolDegistir(cKimlik, 'operasyon')

    // Deneme kayıtları silinmiş olarak bırakılır (kalıcı silme yoktur).
    await aracA.sil([arac.id])
    await aracB.sil([baska.id])
    await supabaseSuruculer(sbA, true).sil([surucu.id])
    expect((await aracA.liste()).find((x) => x.id === arac.id)?.silindi).toBe(true)
  })

  it('istemci tablolara doğrudan yazamaz; deneme süresini uzatamaz', async () => {
    const ham = createClient(URL, ANAHTAR)
    await ham.auth.signInWithPassword({ email: adres('a'), password: sifre })
    const once = (await ham.from('firmalar').select('id, deneme_bitis, durum').single()).data!
    expect((await ham.from('firmalar').update({ deneme_bitis: '2099-01-01' }).eq('id', once.id)).error).not.toBeNull()
    expect((await ham.from('firmalar').update({ durum: 'etkin' }).eq('id', once.id)).error).not.toBeNull()
    expect((await ham.from('firmalar').insert({ ad: 'Sahte Firma' })).error).not.toBeNull()
    expect((await ham.from('firma_uyeleri').update({ rol: 'yonetici' }).eq('kullanici_id', cKimlik)).error).not.toBeNull()
    expect((await ham.from('firma_uyeleri').delete().eq('kullanici_id', cKimlik)).error).not.toBeNull()
    expect((await ham.from('firmalar').select('id, deneme_bitis, durum').single()).data).toEqual(once)
    expect((await ham.from('firmalar').select('id')).data?.length).toBe(1)
  })

  it('üye çıkarılır; çıkış ve yeniden giriş', async () => {
    await a.uyeCikar(cKimlik)
    expect((await a.uyeler()).length).toBe(1)
    expect((await c.mevcut())?.firma).toBeNull()
    expect(await hata(c.davetKabul(davetKodu, 'Duman C'))).toBe('davet_gecersiz')
    await a.cikis()
    expect(await a.mevcut()).toBeNull()
    expect((await a.giris(adres('a'), sifre)).firma?.ad).toBe(`Duman A ${ek}`)
  })
})
