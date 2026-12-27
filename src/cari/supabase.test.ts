import { describe, expect, it } from 'vitest'
import { bosCari } from './kural'
import { caridenSatir, satirdanCari, type CariSatiri } from './supabase'

const satir: CariSatiri = {
  id: 'c1', tur: 'ikisi', unvan: 'Kuzey Lojistik A.Ş.', kisa_ad: 'Kuzey', vergi_dairesi: 'Samsun', vergi_no: '5510022093', yetkili: 'Aylin Kuzey',
  telefon: '0362 555 01 07', eposta: 'a@kuzey.example', sehir: 'Samsun', vade_gun: 30, notlar: 'randevulu',
  adresler: [{ baslik: 'Depo', sehir: 'Samsun', adres: 'Liman Cad.' }], silindi_at: null,
}

describe('cari satırı çevirisi', () => {
  it('veritabanı satırı ekrandaki cariye çevrilir', () => {
    expect(satirdanCari(satir)).toEqual({
      id: 'c1', tur: 'ikisi', unvan: 'Kuzey Lojistik A.Ş.', kisaAd: 'Kuzey', vergiDairesi: 'Samsun', vergiNo: '5510022093', yetkili: 'Aylin Kuzey',
      telefon: '0362 555 01 07', eposta: 'a@kuzey.example', sehir: 'Samsun', vadeGun: 30, not: 'randevulu',
      adresler: [{ baslik: 'Depo', sehir: 'Samsun', adres: 'Liman Cad.' }], silindi: false,
    })
    expect(satirdanCari({ ...satir, silindi_at: '2026-12-01T10:00:00Z' }).silindi).toBe(true)
  })
  it('bozuk adres listesi ekranı bozmaz', () => {
    expect(satirdanCari({ ...satir, adresler: null }).adresler).toEqual([])
    expect(satirdanCari({ ...satir, adresler: 'x' }).adresler).toEqual([])
    expect(satirdanCari({ ...satir, adresler: [null, 5, { baslik: 'Depo', sehir: 7 }] }).adresler).toEqual([{ baslik: 'Depo', sehir: '', adres: '' }])
  })
  it('gönderilen satırda firma, kimlik ve silinme alanı yoktur', () => {
    const s = caridenSatir({ ...bosCari(), unvan: 'Aras Tekstil', vadeGun: 45, not: 'n' })
    expect(Object.keys(s).sort()).toEqual(['adresler', 'eposta', 'kisa_ad', 'notlar', 'sehir', 'telefon', 'tur', 'unvan', 'vade_gun', 'vergi_dairesi', 'vergi_no', 'yetkili'])
    expect(s).toMatchObject({ unvan: 'Aras Tekstil', vade_gun: 45, notlar: 'n' })
  })
})
