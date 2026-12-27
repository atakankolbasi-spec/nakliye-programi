import { describe, expect, it } from 'vitest'
import { bosCari, cariAra, cariDogrula, cariTemizle, gorunenAd } from './kural'

const cari = (ek: Partial<ReturnType<typeof bosCari>> = {}) => ({ ...bosCari(), unvan: 'Aras Tekstil San. A.Ş.', ...ek })

describe('cari kuralları', () => {
  it('boş form geçerli sayılmaz: ünvan zorunlu', () => {
    expect(cariDogrula(bosCari())).toEqual({ unvan: 'unvan' })
    expect(cariDogrula(cari({ unvan: 'A' }))).toEqual({ unvan: 'unvan' })
    expect(cariDogrula(cari({ unvan: 'a'.repeat(201) }))).toEqual({ unvan: 'unvan' })
    expect(cariDogrula(cari())).toEqual({})
  })
  it('vade 0–365 arası tam sayı olmalı', () => {
    for (const v of [-1, 366, 1.5, Number.NaN]) expect(cariDogrula(cari({ vadeGun: v })), String(v)).toEqual({ vadeGun: 'vade' })
    for (const v of [0, 45, 365]) expect(cariDogrula(cari({ vadeGun: v })), String(v)).toEqual({})
  })
  it('e-posta yazıldıysa geçerli olmalı; boş bırakılabilir', () => {
    expect(cariDogrula(cari({ eposta: 'lojistik@' }))).toEqual({ eposta: 'eposta' })
    expect(cariDogrula(cari({ eposta: 'lojistik@aras.example' }))).toEqual({})
  })
  it('uzun alanlar ve fazla adres reddedilir', () => {
    expect(cariDogrula(cari({ kisaAd: 'k'.repeat(61) }))).toEqual({ kisaAd: 'uzun' })
    expect(cariDogrula(cari({ not: 'n'.repeat(1001) }))).toEqual({ not: 'uzun' })
    const adres = { baslik: 'Depo', sehir: 'Bursa', adres: 'OSB' }
    expect(cariDogrula(cari({ adresler: Array.from({ length: 21 }, () => adres) }))).toEqual({ adresler: 'adresSayisi' })
    expect(cariDogrula(cari({ adresler: [{ ...adres, adres: 'a'.repeat(201) }] }))).toEqual({ adresler: 'uzun' })
  })
  it('temizleme: boşlukları kırpar, boş adres satırlarını atar', () => {
    const t = cariTemizle(cari({ unvan: '  Aras   Tekstil ', kisaAd: ' Aras ', eposta: ' Lojistik@Aras.Example ', adresler: [{ baslik: ' ', sehir: '', adres: '  ' }, { baslik: ' Depo ', sehir: ' Bursa', adres: '' }] }))
    expect(t.unvan).toBe('Aras Tekstil')
    expect(t.kisaAd).toBe('Aras')
    expect(t.eposta).toBe('lojistik@aras.example')
    expect(t.adresler).toEqual([{ baslik: 'Depo', sehir: 'Bursa', adres: '' }])
  })
  it('listede kısa ad, yoksa ünvan görünür', () => {
    expect(gorunenAd(cari({ kisaAd: 'Aras Tekstil' }))).toBe('Aras Tekstil')
    expect(gorunenAd(cari())).toBe('Aras Tekstil San. A.Ş.')
  })
  it('arama: ad, vergi no, şehir, yetkili; büyük-küçük ve Türkçe harf duyarsız', () => {
    const c = cari({ kisaAd: 'Işık Çelik', vergiNo: '0710012345', sehir: 'İzmir', yetkili: 'Şule Öz' })
    for (const a of ['isik', 'IŞIK ÇELİK', '07100', 'izmir', 'sule', 'tekstil', '']) expect(cariAra(c, a), a).toBe(true)
    expect(cariAra(c, 'ankara')).toBe(false)
  })
})
