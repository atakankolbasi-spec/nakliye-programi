import { describe, expect, it } from 'vitest'
import { bosYuk } from './kural'
import { bosaltmaSirasi, DORSE, siraDegistir, yuklemePlani } from './plan'
import type { YukKaydi } from './tipler'

const yuk = (id: string, palet: number, ek: Partial<YukKaydi> = {}): YukKaydi => ({
  ...bosYuk('2026-12-28'), id, cmrNo: `CMR-${id}`, bosaltma: null, musteriId: `m-${id}`, palet, kg: palet * 500, m3: palet * 1.2, ldm: palet * 0.4, ...ek,
})
const idler = (y: { yuk: YukKaydi }[]) => y.map((p) => p.yuk.id).join('')

describe('boşaltma sırası', () => {
  it('sıra kaydedilmediyse ilk girilen yük son iner', () => {
    expect(bosaltmaSirasi([yuk('a', 1), yuk('b', 1), yuk('c', 1)]).map((y) => y.id)).toEqual(['c', 'b', 'a'])
  })
  it('kaydedilen sıra uygulanır', () => {
    expect(bosaltmaSirasi([yuk('a', 1, { bosaltma: 2 }), yuk('b', 1, { bosaltma: 3 }), yuk('c', 1, { bosaltma: 1 })]).map((y) => y.id)).toEqual(['c', 'a', 'b'])
  })
  it('sonradan eklenen (sırasız) yük ilk iner', () => {
    expect(bosaltmaSirasi([yuk('a', 1, { bosaltma: 1 }), yuk('b', 1, { bosaltma: 2 }), yuk('c', 1), yuk('d', 1)]).map((y) => y.id)).toEqual(['d', 'c', 'a', 'b'])
  })
  it('alanı hiç olmayan eski kayıt sırasız sayılır', () => {
    const eski = (id: string) => { const y = yuk(id, 1) as Partial<YukKaydi>; delete y.bosaltma; return y as YukKaydi }
    expect(bosaltmaSirasi([eski('a'), eski('b')]).map((y) => y.id)).toEqual(['b', 'a'])
  })
  it('girdiyi değiştirmez', () => {
    const y = [yuk('a', 1), yuk('b', 1)]
    bosaltmaSirasi(y)
    expect(y.map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('yükleme planı', () => {
  const plan = yuklemePlani({ yukler: [yuk('a', 14), yuk('b', 10), yuk('c', 5)] })
  it('son inecek en öne, ilk inecek arka kapıya yerleşir', () => {
    expect(idler(plan.sirali)).toBe('cba')
    expect(plan.sirali.map((p) => p.sira)).toEqual([1, 2, 3])
    expect(idler(plan.ondenArkaya)).toBe('abc')
    expect(plan.yerler).toHaveLength(33)
    expect(plan.yerler.map((p) => p?.yuk.id ?? '.').join('')).toBe('a'.repeat(14) + 'b'.repeat(10) + 'c'.repeat(5) + '....')
  })
  it('renk seferdeki yük sırasına göredir', () => {
    expect(plan.sirali.map((p) => `${p.yuk.id}${p.renk}`)).toEqual(['c2', 'b1', 'a0'])
  })
  it('toplamlar ve kalan pay', () => {
    expect(plan.toplam).toEqual({ palet: 29, yer: 29, kg: 14_500, m3: 34.8, uzunluk: 11.6 })
    expect(plan.bos).toEqual({ palet: 4, uzunluk: 2, kg: 9_500 })
    expect(plan.uygun).toEqual({ palet: true, uzunluk: true, kg: true, hepsi: true })
  })
  it('tam dolu dorse uygundur', () => {
    const p = yuklemePlani({ yukler: [yuk('a', 33, { ldm: 13.6, kg: 24_000 })] })
    expect(p.bos).toEqual({ palet: 0, uzunluk: 0, kg: 0 })
    expect(p.uygun.hepsi).toBe(true)
    expect(p.yerler.every((y) => y?.yuk.id === 'a')).toBe(true)
  })
  it('sığmayan palet yerleştirilmez ve uyarı verir', () => {
    const p = yuklemePlani({ yukler: [yuk('a', 30), yuk('b', 6)] })
    expect(p.yerler).toHaveLength(DORSE.palet)
    expect(p.yerler.filter((y) => y?.yuk.id === 'b')).toHaveLength(3)
    expect(p.bos.palet).toBe(-3)
    expect(p.uygun).toMatchObject({ palet: false, uzunluk: false, hepsi: false })
  })
  it('ağırlık ve uzunluk ayrı ayrı denetlenir', () => {
    expect(yuklemePlani({ yukler: [yuk('a', 10, { kg: 24_000.5 })] }).uygun).toEqual({ palet: true, uzunluk: true, kg: false, hepsi: false })
    expect(yuklemePlani({ yukler: [yuk('a', 10, { ldm: 13.61 })] }).uygun).toEqual({ palet: true, uzunluk: false, kg: true, hepsi: false })
  })
  it('LDM yazılmadıysa uzunluk paletten hesaplanır; paletsiz yük yalnızca uzunlukla görünür', () => {
    const p = yuklemePlani({ yukler: [yuk('a', 10, { ldm: 0 }), yuk('b', 0, { ldm: 3, kg: 2000 })] })
    expect(p.sirali.map((x) => x.uzunluk)).toEqual([3, 4])
    // Paletsiz 3 m'lik yük üç sırayı (9 yer) kaplar; son girildiği için ilk iner, kapı tarafındadır.
    expect(p.yerler.map((y) => y?.yuk.id ?? '.').join('')).toBe('a'.repeat(10) + 'b'.repeat(9) + '.'.repeat(14))
    expect(p.toplam).toMatchObject({ palet: 10, yer: 19, uzunluk: 7 })
    expect(p.bos.palet).toBe(14)
  })
  it('paletsiz yük tam dorseyi kaplayınca boş yer kalmaz; taşarsa uyarı verir', () => {
    expect(yuklemePlani({ yukler: [yuk('a', 0, { ldm: 13.6 })] }).bos.palet).toBe(0)
    const p = yuklemePlani({ yukler: [yuk('a', 0, { ldm: 12.4 }), yuk('b', 4)] })
    expect(p.toplam.yer).toBe(37)
    expect(p.uygun.palet).toBe(false)
    expect(p.yerler.filter((y) => y?.yuk.id === 'b')).toHaveLength(0)
  })
  it('yüksüz ya da ölçüsüz sefer boş plan verir', () => {
    expect(yuklemePlani({ yukler: [] }).yerler.every((y) => y === null)).toBe(true)
    const p = yuklemePlani({ yukler: [yuk('a', 0, { ldm: 0, kg: 0, m3: 0 })] })
    expect(p.toplam).toEqual({ palet: 0, yer: 0, kg: 0, m3: 0, uzunluk: 0 })
    expect(p.uygun.hepsi).toBe(true)
  })
})

describe('sıra değiştirme', () => {
  it('bir basamak öne ve sona alır', () => {
    expect(siraDegistir(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(siraDegistir(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
  })
  it('uçta ve bilinmeyen kimlikte değişmez', () => {
    const d = ['a', 'b', 'c']
    expect(siraDegistir(d, 'a', -1)).toBe(d)
    expect(siraDegistir(d, 'c', 1)).toBe(d)
    expect(siraDegistir(d, 'x', 1)).toBe(d)
  })
})
