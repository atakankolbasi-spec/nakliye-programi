import { describe, expect, it } from 'vitest'
import { aracAra, aracDogrula, aracTemizle, bosArac, bosSurucu, plakaDuz, plakaDuzelt, plakayaGore, surucuAra, surucuDogrula, surucuTemizle } from './kural'
import type { AracKaydi } from './tipler'

describe('plaka', () => {
  it('bitişik ya da küçük harfle yazılan Türkiye plakasını tek biçime getirir', () => {
    expect(plakaDuzelt('34abc123')).toBe('34 ABC 123')
    expect(plakaDuzelt('  34  abc   123 ')).toBe('34 ABC 123')
    expect(plakaDuzelt('34-ABC-123')).toBe('34 ABC 123')
    expect(plakaDuzelt('06 a 1234')).toBe('06 A 1234')
    expect(plakaDuzelt('34a12345')).toBe('34 A 12345')
    expect(plakaDuzelt('35izm35')).toBe('35 IZM 35')
    expect(plakaDuzelt('34 ıi 34')).toBe('34 II 34')
  })
  it('yabancı plakaya dokunmaz, yalnızca büyük harfe çevirir', () => {
    expect(plakaDuzelt('b 1234 ab')).toBe('B 1234 AB')
    expect(plakaDuzelt('CA1234AB')).toBe('CA1234AB')
  })
  it('karşılaştırma biçimi yalnızca harf ve rakamdır', () => {
    expect(plakaDuz('34 abc-123')).toBe('34ABC123')
    expect(plakaDuz('34ABC123')).toBe(plakaDuz('34 ABC 123'))
  })
})

describe('araç kuralları', () => {
  const arac = (ek = {}) => ({ ...bosArac(), plaka: '34 ABC 123', ...ek })
  it('yalnızca plaka zorunludur', () => {
    expect(aracDogrula(arac())).toEqual({})
    expect(aracDogrula(arac({ plaka: ' ' }))).toEqual({ plaka: 'plaka' })
    expect(aracDogrula(arac({ plaka: 'A' }))).toEqual({ plaka: 'plaka' })
    expect(aracDogrula(arac({ plaka: '- -' }))).toEqual({ plaka: 'plaka' })
    expect(aracDogrula(arac({ plaka: 'A'.repeat(21) }))).toEqual({ plaka: 'plaka' })
  })
  it('model yılı boş olabilir; doluysa 1950–2100 arasında tam sayı olmalı', () => {
    expect(aracDogrula(arac({ modelYili: 2021 }))).toEqual({})
    for (const y of [1949, 2101, 2020.5, Number.NaN]) expect(aracDogrula(arac({ modelYili: y }))).toEqual({ modelYili: 'yil' })
  })
  it('uzun alanları reddeder', () => {
    expect(aracDogrula(arac({ marka: 'm'.repeat(41), model: 'm'.repeat(41), not: 'n'.repeat(1001) }))).toEqual({ marka: 'uzun', model: 'uzun', not: 'uzun' })
    expect(aracDogrula(arac({ tur: 'dorse', dorseTipi: 't'.repeat(41) }))).toEqual({ dorseTipi: 'uzun' })
  })
  it('temizlerken plakayı düzeltir, boşlukları kırpar, çekicide dorse tipini atar', () => {
    expect(aracTemizle(arac({ plaka: '34abc123', marka: '  Volvo ', model: 'FH   460', dorseTipi: 'Tenteli', not: ' not ' })))
      .toEqual({ tur: 'cekici', plaka: '34 ABC 123', marka: 'Volvo', model: 'FH 460', modelYili: null, dorseTipi: '', durum: 'musait', not: 'not' })
    expect(aracTemizle(arac({ tur: 'dorse', dorseTipi: ' Tenteli ' })).dorseTipi).toBe('Tenteli')
  })
  it('plaka, marka ve modelde arar; plaka bitişik de bulunur', () => {
    const a = arac({ marka: 'Mercedes-Benz', model: 'Actros 1848' })
    for (const q of ['34 abc', '34abc', 'ABC123', 'mercedes', 'actros', 'benz actros', '']) expect(aracAra(a, q)).toBe(true)
    for (const q of ['volvo', '35']) expect(aracAra(a, q)).toBe(false)
    expect(aracAra(arac({ tur: 'dorse', dorseTipi: 'Frigorifik' }), 'frigo')).toBe(true)
  })
  it('sıralama: önce çekiciler, sonra dorseler; plakada sayılar sayı gibi sıralanır', () => {
    const k = (id: string, tur: 'cekici' | 'dorse', plaka: string): AracKaydi => ({ ...bosArac(), id, tur, plaka, silindi: false })
    const sirali = [k('1', 'dorse', '06 DRS 07'), k('2', 'cekici', '34 ABC 123'), k('3', 'cekici', '06 ANK 61'), k('4', 'cekici', '34 ABC 99')].sort(plakayaGore)
    expect(sirali.map((a) => a.plaka)).toEqual(['06 ANK 61', '34 ABC 99', '34 ABC 123', '06 DRS 07'])
  })
})

describe('sürücü kuralları', () => {
  const surucu = (ek = {}) => ({ ...bosSurucu(), ad: 'Mehmet Yılmaz', ...ek })
  it('yalnızca ad zorunludur', () => {
    expect(surucuDogrula(surucu())).toEqual({})
    expect(surucuDogrula(surucu({ ad: ' M ' }))).toEqual({ ad: 'ad' })
    expect(surucuDogrula(surucu({ ad: 'a'.repeat(121) }))).toEqual({ ad: 'ad' })
  })
  it('TC kimlik no boş olabilir; doluysa 11 rakam olmalı', () => {
    expect(surucuDogrula(surucu({ tcNo: '10000000146' }))).toEqual({})
    expect(surucuDogrula(surucu({ tcNo: '100 000 001 46' }))).toEqual({})
    for (const t of ['123', '1000000014a', '100000001466']) expect(surucuDogrula(surucu({ tcNo: t }))).toEqual({ tcNo: 'tc' })
  })
  it('uzun alanları reddeder', () => {
    expect(surucuDogrula(surucu({ telefon: '5'.repeat(41), ehliyetNo: 'e'.repeat(31), not: 'n'.repeat(1001) }))).toEqual({ telefon: 'uzun', ehliyetNo: 'uzun', not: 'uzun' })
  })
  it('temizlerken kırpar, TC nodaki boşlukları atar', () => {
    expect(surucuTemizle({ ad: '  Mehmet   Yılmaz ', telefon: ' 0532 555 01 44 ', tcNo: '100 000 001 46', ehliyetNo: ' E-1 ', not: ' x ' }))
      .toEqual({ ad: 'Mehmet Yılmaz', telefon: '0532 555 01 44', tcNo: '10000000146', ehliyetNo: 'E-1', not: 'x' })
  })
  it('ad ve telefonda arar; kimlik numarasında aramaz', () => {
    const s = surucu({ telefon: '0532 555 01 44', tcNo: '10000000146', ehliyetNo: 'E-445566' })
    for (const q of ['mehmet', 'YILMAZ', 'yilmaz', '0532', '5550144', '555 01', '']) expect(surucuAra(s, q)).toBe(true)
    for (const q of ['ali', '10000000146', 'E-445566', '0999']) expect(surucuAra(s, q)).toBe(false)
  })
})
