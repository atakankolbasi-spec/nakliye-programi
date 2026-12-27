import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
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
  const a = supabaseOturum(URL, ANAHTAR)
  const b = supabaseOturum(URL, ANAHTAR)
  const c = supabaseOturum(URL, ANAHTAR)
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
