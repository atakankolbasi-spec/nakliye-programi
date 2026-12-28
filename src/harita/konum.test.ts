import { describe, expect, it } from 'vitest'
import type { Sefer } from '../alan/tipler'
import { seferler } from '../veri/demoVeri'
import { egri, ilerleme, izdusum, seferRotasi, yerBul } from './konum'
import { ILLER } from './sehirler'
import { HARITA } from './ulkeler'

const sefer = (durum: Sefer['durum'], yukleme: string, teslim: string, a = 'İstanbul', b = 'Ankara'): Sefer => ({
  id: 'x', no: 'S-1', tur: 'yurtici', durum, paraBirimi: 'TRY', kur: 1,
  yukler: [{ id: 'y', musteriId: 'm', yuklemeYeri: a, yuklemeTarihi: yukleme, teslimYeri: b, teslimTarihi: teslim, navlun: 1, vadeGun: 0 }],
  masraflar: [], arac: { kaynak: 'tedarikci', tedarikciId: 't', plaka: '', surucuAdi: '', alisNavlunu: 0 },
})

describe('yer bulma', () => {
  it('81 ilin hepsi var ve haritanın içinde', () => {
    expect(Object.keys(ILLER)).toHaveLength(81)
    for (const ad of Object.keys(ILLER)) {
      const k = yerBul(ad)!
      expect(k.x, ad).toBeGreaterThan(0); expect(k.x, ad).toBeLessThan(HARITA.en)
      expect(k.y, ad).toBeGreaterThan(0); expect(k.y, ad).toBeLessThan(HARITA.boy)
    }
  })
  it('büyük-küçük harf, Türkçe harf ve ek açıklama fark etmez', () => {
    const ist = yerBul('İstanbul')
    for (const yazim of ['istanbul', 'ISTANBUL', '  İSTANBUL ', 'İstanbul / Tuzla', 'Istanbul (Avrupa)', 'İstanbul, Türkiye']) expect(yerBul(yazim), yazim).toEqual(ist)
    expect(yerBul('izmit')).toEqual(yerBul('Kocaeli'))
    expect(yerBul('Munih')).toEqual(yerBul('Münih'))
  })
  it('bilinmeyen ya da boş yer için null', () => {
    expect(yerBul('Olmayanşehir')).toBeNull()
    expect(yerBul('')).toBeNull()
  })
  it('İstanbul Ankara’nın batısında ve kuzeyinde; izdüşüm sonlu', () => {
    const [a, b] = [yerBul('İstanbul')!, yerBul('Ankara')!]
    expect(a.x).toBeLessThan(b.x); expect(a.y).toBeLessThan(b.y)
    expect(izdusum(Number.NaN, 40)).toBeNull()
  })
  it('örnek verideki bütün yükleme ve teslim yerleri bulunur', () => {
    for (const s of seferler) for (const y of s.yukler) {
      expect(yerBul(y.yuklemeYeri), y.yuklemeYeri).not.toBeNull()
      expect(yerBul(y.teslimYeri), y.teslimYeri).not.toBeNull()
    }
  })
})

describe('ilerleme', () => {
  it('yolda: geçen günün toplam güne oranı, %5–%95 arasında', () => {
    expect(ilerleme(sefer('yolda', '2026-12-20', '2026-12-30'), '2026-12-25')).toBeCloseTo(0.5)
    expect(ilerleme(sefer('yolda', '2026-12-28', '2027-01-02'), '2026-12-26')).toBe(0.05)
    expect(ilerleme(sefer('yolda', '2026-12-01', '2026-12-05'), '2026-12-26')).toBe(0.95)
  })
  it('yolda ama tarihler aynı ya da bozuk: yarı yol', () => {
    expect(ilerleme(sefer('yolda', '2026-12-26', '2026-12-26'), '2026-12-26')).toBe(0.5)
    expect(ilerleme(sefer('yolda', 'bozuk', ''), '2026-12-26')).toBe(0.5)
  })
  it('planlandı ve yüklendi 0; teslim edilmiş ve sonrası 1', () => {
    expect(ilerleme(sefer('planlandi', '2026-12-20', '2026-12-30'), '2026-12-25')).toBe(0)
    expect(ilerleme(sefer('yuklendi', '2026-12-20', '2026-12-30'), '2026-12-25')).toBe(0)
    for (const d of ['teslim_edildi', 'fatura_bekliyor', 'kapandi'] as const) expect(ilerleme(sefer(d, '2026-12-20', '2026-12-30'), '2026-12-25')).toBe(1)
  })
})

describe('rota', () => {
  it('ilk yükleme yerinden son teslim yerine; araç konumu yolun üstünde', () => {
    const r = seferRotasi(sefer('yolda', '2026-12-20', '2026-12-30'), '2026-12-25')!
    expect(r.bas).toEqual(yerBul('İstanbul')); expect(r.bit).toEqual(yerBul('Ankara'))
    expect(r.arac.x).toBeGreaterThan(r.bas.x); expect(r.arac.x).toBeLessThan(r.bit.x)
    expect(r.tamYol).toMatch(/^M[\d.]+ [\d.]+Q/); expect(r.gidilenYol).toMatch(/^M[\d.]+ [\d.]+Q/)
    expect(r.tamYol + r.gidilenYol).not.toMatch(/NaN|Infinity/)
  })
  it('yeri bilinmeyen, yükü olmayan ya da aynı yere giden sefer için null', () => {
    expect(seferRotasi(sefer('yolda', '2026-12-20', '2026-12-30', 'Bilinmez', 'Ankara'), '2026-12-25')).toBeNull()
    expect(seferRotasi({ ...sefer('yolda', '2026-12-20', '2026-12-30'), yukler: [] }, '2026-12-25')).toBeNull()
    expect(seferRotasi(sefer('yolda', '2026-12-20', '2026-12-30', 'Ankara', 'ankara'), '2026-12-25')).toBeNull()
  })
  it('eğri uçlarda başlangıç ve bitiş noktasını verir', () => {
    const [a, b] = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
    expect(egri(a, b, 0).nokta).toEqual(a)
    expect(egri(a, b, 1).nokta).toEqual(b)
  })
})
