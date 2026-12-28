import { describe, expect, it } from 'vitest'
import { bosSefer, bosYuk } from './kural'
import { satirdanSefer, sefertenSatir, yuktenSatir, type SeferSatiri, type YukSatiri } from './supabase'

const yuk = (sira: number, ek: Partial<YukSatiri> = {}): YukSatiri => ({
  id: `y${sira}`, sira, musteri_id: 'm1', yukleme_yeri: 'Ankara', yukleme_tarihi: '2026-12-28', teslim_yeri: 'Rotterdam', teslim_tarihi: '2027-01-04',
  navlun: '2650.00', vade_gun: 45, palet: 14, kg: '9000.00', m3: '16.80', ldm: '5.60', gonderici: 'Ege Tekstil A.Ş.', alici: 'Holland Textiles BV', mal_cinsi: 'Kumaş',
  gonderici_adres: 'OSB 12. Cad. No 4 Ankara', alici_adres: 'Havenstraat 5 Rotterdam', ambalaj: 'Palet', cmr_sira: sira + 6, bosaltma_sira: null, ...ek,
})
const satir: SeferSatiri = {
  id: 's1', no: 'SF-1050', tur: 'yurtdisi', durum: 'yolda', para_birimi: 'EUR', kur: '36.5000', km: 3100, arac_kaynak: 'ozmal',
  cekici_id: 'c1', dorse_id: null, surucu_id: 'su1', tedarikci_id: null, ted_plaka: '', ted_surucu: '', alis_navlunu: '0.00',
  masraf_yakit: '900.00', masraf_yol: '350.00', masraf_surucu: '400.00', masraf_diger: '0.00', notlar: 'Kapıkule', silindi_at: null,
  sefer_yukleri: [yuk(2, { musteri_id: 'm2' }), yuk(1)],
}

describe('sefer satırı çevirisi', () => {
  it('veritabanı satırı ekrandaki sefere çevrilir; metin gelen sayılar sayı olur, yükler sıraya dizilir', () => {
    const s = satirdanSefer(satir)
    expect(s).toMatchObject({
      id: 's1', no: 'SF-1050', silindi: false, tur: 'yurtdisi', durum: 'yolda', paraBirimi: 'EUR', kur: 36.5, km: 3100, aracKaynak: 'ozmal',
      cekiciId: 'c1', dorseId: '', surucuId: 'su1', tedarikciId: '', alisNavlunu: 0, masraf: { yakit: 900, yol: 350, surucu: 400, diger: 0 }, not: 'Kapıkule',
    })
    expect(s.yukler.map((y) => y.id)).toEqual(['y1', 'y2'])
    expect(s.yukler[0]).toEqual({
      id: 'y1', musteriId: 'm1', yuklemeYeri: 'Ankara', yuklemeTarihi: '2026-12-28', teslimYeri: 'Rotterdam', teslimTarihi: '2027-01-04',
      navlun: 2650, vadeGun: 45, palet: 14, kg: 9000, m3: 16.8, ldm: 5.6, gonderici: 'Ege Tekstil A.Ş.', alici: 'Holland Textiles BV', malCinsi: 'Kumaş',
      gondericiAdres: 'OSB 12. Cad. No 4 Ankara', aliciAdres: 'Havenstraat 5 Rotterdam', ambalaj: 'Palet', cmrNo: 'CMR-0007', bosaltma: null,
    })
    expect(satirdanSefer({ ...satir, sefer_yukleri: [yuk(1, { bosaltma_sira: 2 })] }).yukler[0].bosaltma).toBe(2)
    expect(satirdanSefer({ ...satir, silindi_at: '2026-12-01T10:00:00Z' }).silindi).toBe(true)
  })
  it('gönderilen seferde firma, numara, kimlik ve silinme alanı yoktur', () => {
    const s = sefertenSatir({ ...bosSefer('2026-12-28'), cekiciId: 'c1', surucuId: 'su1', not: 'n', masraf: { yakit: 1, yol: 2, surucu: 3, diger: 4 } })
    expect(Object.keys(s).sort()).toEqual([
      'alis_navlunu', 'arac_kaynak', 'cekici_id', 'dorse_id', 'durum', 'km', 'kur', 'masraf_diger', 'masraf_surucu', 'masraf_yakit', 'masraf_yol',
      'notlar', 'para_birimi', 'surucu_id', 'ted_plaka', 'ted_surucu', 'tedarikci_id', 'tur',
    ])
    expect(s).toMatchObject({ cekici_id: 'c1', surucu_id: 'su1', notlar: 'n', masraf_yakit: 1, masraf_diger: 4 })
  })
  it('gönderilen yükte kimlik yalnız kayıtlı yükte bulunur', () => {
    const y = { ...bosYuk('2026-12-28'), musteriId: 'm1', yuklemeYeri: 'Ankara', teslimYeri: 'Konya', malCinsi: 'Kumaş' }
    expect('id' in yuktenSatir(y)).toBe(false)
    expect(yuktenSatir({ ...y, id: 'y9' })).toMatchObject({ id: 'y9', musteri_id: 'm1', yukleme_yeri: 'Ankara', teslim_yeri: 'Konya', mal_cinsi: 'Kumaş' })
    expect(yuktenSatir({ ...y, gondericiAdres: 'OSB', aliciAdres: 'Havenstraat 5', ambalaj: 'Koli' })).toMatchObject({ gonderici_adres: 'OSB', alici_adres: 'Havenstraat 5', ambalaj: 'Koli' })
    // CMR numarasını veritabanı verir; istemci göndermez.
    expect(Object.keys(yuktenSatir({ ...y, id: 'y9', cmrNo: 'CMR-0001' } as never))).not.toContain('cmr_sira')
    expect(Object.keys(yuktenSatir(y))).not.toContain('firma_id')
    expect(Object.keys(yuktenSatir(y))).not.toContain('sefer_id')
  })
})
