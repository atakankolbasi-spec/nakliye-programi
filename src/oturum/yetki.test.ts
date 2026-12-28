import { describe, expect, it } from 'vitest'
import type { Firma } from './tipler'
import { adGecerli, denemeDurumu, firmaBilgisiTemizle, epostaGecerli, gunEkle, sifreGecerli, yazabilir, yonetebilir } from './yetki'

const firma = (f: Partial<Firma>): Firma => ({ id: 'f', ad: 'Aras', durum: 'deneme', denemeBitis: '2026-12-31', adres: '', telefon: '', ...f })

describe('rol yetkileri', () => {
  it('yönetici ve operasyon yazar, görüntüleyici ve firmasız yazamaz', () => {
    expect([yazabilir('yonetici'), yazabilir('operasyon'), yazabilir('goruntuleyici'), yazabilir(null)]).toEqual([true, true, false, false])
  })
  it('yalnızca yönetici kullanıcıları yönetir', () => {
    expect([yonetebilir('yonetici'), yonetebilir('operasyon'), yonetebilir('goruntuleyici'), yonetebilir(null)]).toEqual([true, false, false, false])
  })
})

describe('deneme durumu', () => {
  it('kalan günü sayar', () => {
    expect(denemeDurumu(firma({}), '2026-12-17')).toEqual({ deneme: true, kalanGun: 14, saltOkunur: false })
  })
  it('son gün yazılabilir, kalan 0', () => {
    expect(denemeDurumu(firma({}), '2026-12-31')).toEqual({ deneme: true, kalanGun: 0, saltOkunur: false })
  })
  it('bitince salt okunur', () => {
    expect(denemeDurumu(firma({}), '2027-01-01')).toEqual({ deneme: true, kalanGun: 0, saltOkunur: true })
  })
  it('etkin firma süreye bakmaz', () => {
    expect(denemeDurumu(firma({ durum: 'etkin' }), '2030-01-01')).toEqual({ deneme: false, kalanGun: 0, saltOkunur: false })
  })
  it('durdurulan firma salt okunur', () => {
    expect(denemeDurumu(firma({ durum: 'durduruldu' }), '2026-12-17')).toEqual({ deneme: false, kalanGun: 0, saltOkunur: true })
  })
  it('ay ve yıl sınırını doğru sayar', () => {
    expect(gunEkle('2026-12-27', 14)).toBe('2027-01-10')
    expect(denemeDurumu(firma({ denemeBitis: '2027-01-10' }), '2026-12-27').kalanGun).toBe(14)
  })
})

describe('form kuralları', () => {
  it('şifre en az 8 karakter', () => {
    expect([sifreGecerli('1234567'), sifreGecerli('12345678')]).toEqual([false, true])
  })
  it('e-posta biçimi', () => {
    expect(['ali@aras.com', ' ali@aras.com ', 'ali@aras', 'ali aras@x.com', '@x.com', ''].map(epostaGecerli)).toEqual([true, true, false, false, false, false])
  })
  it('ad 2–120 karakter, boşluk sayılmaz', () => {
    expect([adGecerli(' A '), adGecerli('Al'), adGecerli('x'.repeat(121)), adGecerli('   ')]).toEqual([false, true, false, false])
  })
})

describe('firma belge bilgisi', () => {
  it('adres ve telefon kırpılır; sınırı aşan reddedilir', () => {
    expect(firmaBilgisiTemizle('  Ostim  OSB 12. Cad. ', ' 0312 555 01 01 ')).toEqual({ adres: 'Ostim OSB 12. Cad.', telefon: '0312 555 01 01' })
    expect(firmaBilgisiTemizle('', '')).toEqual({ adres: '', telefon: '' })
    expect(firmaBilgisiTemizle('a'.repeat(200), '1'.repeat(40))).not.toBeNull()
    expect(firmaBilgisiTemizle('a'.repeat(201), '')).toBeNull()
    expect(firmaBilgisiTemizle('', '1'.repeat(41))).toBeNull()
  })
})
