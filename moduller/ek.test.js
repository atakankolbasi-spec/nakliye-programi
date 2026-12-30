import test from 'node:test'
import assert from 'node:assert/strict'
import { musteriRiski } from './musteri-risk.js'
import { parsiyelOnerileri } from './parsiyel-eslestir.js'
import { telefonDuzelt, whatsappBaglantisi, teklifMetni, ekstreMetni, takipMetni } from './whatsapp.js'

const bugun = '2026-12-29'
test('müşteri riski: borcu olmayan müşteri', () => {
  const r = musteriRiski([{ id: 'a', tutar: 1000, vade: '2026-12-01' }], [{ tutar: 1000 }], bugun)
  assert.deepEqual([r.bakiye, r.vadesiGecen, r.duzey, r.nedenler], [0, 0, 'yok', []])
})
test('müşteri riski: tahsilat en eski vadeye sayılır', () => {
  const r = musteriRiski([
    { id: 'yeni', tutar: 5000, vade: '2027-01-15' }, { id: 'eski', tutar: 3000, vade: '2026-12-19' },
    { id: 'iptal', tutar: 9000, vade: '2026-01-01', iptal: true }], [{ tutar: 1000 }], bugun)
  assert.deepEqual([r.bakiye, r.vadesiGecen, r.enUzunGecikme, r.duzey, r.nedenler], [7000, 2000, 10, 'orta', ['vadesi_gecen']])
  assert.deepEqual(r.gecikenler, [{ id: 'eski', kalan: 2000, gecikme: 10 }])
})
test('müşteri riski: 30 günü aşan gecikme ve limit aşımı yüksek risktir', () => {
  const uzun = musteriRiski([{ id: 'a', tutar: 100, vade: '2026-11-01' }], [], bugun)
  assert.deepEqual([uzun.duzey, uzun.nedenler, uzun.enUzunGecikme], ['yuksek', ['uzun_gecikme'], 58])
  const limit = musteriRiski([{ id: 'a', tutar: 8000, vade: '2027-02-01' }], [], bugun, { limit: 10000, yeniTutar: 3500 })
  assert.deepEqual([limit.yeniBakiye, limit.limitAsimi, limit.duzey, limit.nedenler], [11500, 1500, 'yuksek', ['limit_asimi']])
  assert.equal(musteriRiski([{ id: 'a', tutar: 8000 }], [], bugun, { limit: 10000, yeniTutar: 2000 }).duzey, 'yok')
})
test('müşteri riski: fazla ödeme ve vadesiz sipariş', () => {
  const r = musteriRiski([{ id: 'a', tutar: 500, vade: null }], [{ tutar: 700 }, { tutar: -50 }], bugun)
  assert.deepEqual([r.bakiye, r.fazlaOdeme, r.duzey], [0, 200, 'yok'])
  assert.throws(() => musteriRiski([{ id: 'a', tutar: 5, vade: 'bozuk' }], [], bugun), /gecersiz_tarih/)
})

const s = (id, cikis, varis, tarih, palet, kg = palet * 500, ek = {}) => ({ id, cikis, varis, tarih, palet, kg, tutar: 1000, ...ek })
test('parsiyel: aynı yöne giden siparişler tek sefere toplanır', () => {
  const o = parsiyelOnerileri([
    s('a', 'Bursa', 'Münih', '2026-12-28', 14), s('b', 'bursa ', 'MÜNİH', '2026-12-29', 10), s('c', 'Bursa', 'Münih', '2026-12-29', 5),
    s('d', 'İzmir', 'Ankara', '2026-12-28', 10), s('e', 'Bursa', 'Köln', '2026-12-28', 8)])
  assert.equal(o.length, 1)
  assert.deepEqual([o[0].siparisler, o[0].palet, o[0].ldm, o[0].kg, o[0].tutar, o[0].dolulukYuzde, o[0].duraklar], [['a', 'b', 'c'], 29, 11.6, 14500, 3000, 85, 1])
})
test('parsiyel: dorseye sığmayan ikinci sefere kalır, tarihi uzak olan eklenmez', () => {
  const o = parsiyelOnerileri([
    s('a', 'Bursa', 'Münih', '2026-12-28', 20), s('b', 'Bursa', 'Münih', '2026-12-28', 16), s('c', 'Bursa', 'Münih', '2026-12-28', 12),
    s('d', 'Bursa', 'Münih', '2026-12-29', 10), s('e', 'Bursa', 'Münih', '2027-01-10', 5)])
  assert.deepEqual(o.map((x) => [x.siparisler, x.palet]), [[['a', 'c'], 32], [['b', 'd'], 26]])
})
test('parsiyel: ağırlık sınırı ve bölgeye göre toplama', () => {
  assert.deepEqual(parsiyelOnerileri([s('a', 'Bursa', 'Münih', '2026-12-28', 10, 15000), s('b', 'Bursa', 'Münih', '2026-12-28', 10, 12000)]), [])
  const o = parsiyelOnerileri([
    s('a', 'Bursa', 'Münih', '2026-12-28', 10, 5000, { varisBolge: 'Almanya' }), s('b', 'Bursa', 'Köln', '2026-12-28', 10, 5000, { varisBolge: 'Almanya' })])
  assert.deepEqual([o[0].siparisler, o[0].hedef, o[0].duraklar], [['a', 'b'], 'Almanya', 2])
})
test('parsiyel: ölçüsüz ya da tek başına sığmayan sipariş öneriye girmez; LDM palete tercih edilir', () => {
  assert.deepEqual(parsiyelOnerileri([s('a', 'Bursa', 'Münih', '2026-12-28', 0), s('b', 'Bursa', 'Münih', '2026-12-28', 40), s('c', 'Bursa', 'Münih', '2026-12-28', 5)]), [])
  const o = parsiyelOnerileri([s('a', 'Bursa', 'Münih', '2026-12-28', 2, 1000, { ldm: 7 }), s('b', 'Bursa', 'Münih', '2026-12-28', 2, 1000, { ldm: 6.6 }), s('c', 'Bursa', 'Münih', '2026-12-28', 2, 1000, { ldm: 1 })])
  assert.deepEqual([o[0].siparisler, o[0].ldm, o[0].dolulukYuzde], [['a', 'b'], 13.6, 100])
})

test('WhatsApp: telefon düzeltme', () => {
  assert.deepEqual(['0532 123 45 67', '5321234567', '+90 (532) 123-45-67', '00905321234567', '+49 170 1234567', '123', '0132 123 45 67', ''].map((t) => telefonDuzelt(t)),
    ['905321234567', '905321234567', '905321234567', '905321234567', '491701234567', null, null, null])
})
test('WhatsApp: bağlantı ve metinler', () => {
  const metin = teklifMetni({ firma: 'Aras Nakliyat', no: 'TK-12', musteri: 'Ege Seramik', cikis: 'İzmir', varis: 'Köln', tutar: 3100, paraBirimi: 'EUR', gecerlilik: '2027-01-15' })
  assert.equal(metin, 'Sayın Ege Seramik,\nAras Nakliyat fiyat teklifi (TK-12)\nGüzergâh: İzmir → Köln\nNavlun: 3.100,00 EUR\nGeçerlilik: 15.01.2027')
  assert.equal(whatsappBaglantisi('0532 123 45 67', 'Merhaba & hoş geldiniz'), 'https://wa.me/905321234567?text=Merhaba%20%26%20ho%C5%9F%20geldiniz')
  assert.equal(whatsappBaglantisi('123', 'x'), null)
  assert.equal(ekstreMetni({ firma: 'Aras Nakliyat', bakiye: 7000, vadesiGecen: 2000, paraBirimi: 'TRY', tarih: '2026-12-29' }),
    'Aras Nakliyat cari hesap özeti (29.12.2026)\nAçık bakiye: 7.000,00 TRY\nVadesi geçen: 2.000,00 TRY')
  assert.match(ekstreMetni({ firma: 'A', bakiye: 0, vadesiGecen: 0, paraBirimi: 'TRY', tarih: '2026-12-29' }), /bulunmuyor/)
  assert.equal(takipMetni({ firma: 'Aras Nakliyat', no: 'SF-7', cikis: 'Bursa', varis: 'Münih', durum: 'Yolda', baglanti: 'https://ornek.test/t/abc' }),
    'Aras Nakliyat · SF-7\nBursa → Münih\nDurum: Yolda\nCanlı takip: https://ornek.test/t/abc')
})
