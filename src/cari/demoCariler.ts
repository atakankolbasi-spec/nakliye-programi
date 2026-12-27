import { cariler } from '../veri/demoVeri'
import { bosCari } from './kural'
import type { CariGirdi, CariKaydi } from './tipler'

/** Örnek veri gezintisindeki carilerin ayrıntıları. Hepsi uydurmadır. */
const ayrinti: Record<string, Partial<CariGirdi>> = {
  'm-aras': { unvan: 'Aras Tekstil San. A.Ş.', vergiDairesi: 'Bursa', vergiNo: '0710012345', yetkili: 'Kemal Aras', telefon: '0224 555 01 01', sehir: 'Bursa', vadeGun: 45, adresler: [{ baslik: 'Fabrika', sehir: 'Bursa', adres: 'OSB 3. Cad. No:8, Nilüfer' }] },
  'm-demir': { unvan: 'Demir Çelik San. Ltd. Şti.', vergiDairesi: 'Kocaeli', vergiNo: '2840098761', yetkili: 'Hakan Demir', telefon: '0262 555 01 02', sehir: 'Kocaeli', vadeGun: 60 },
  'm-nova': { unvan: 'Nova Kimya A.Ş.', vergiDairesi: 'İzmir', vergiNo: '6310045522', yetkili: 'Elif Nova', telefon: '0232 555 01 03', sehir: 'İzmir', vadeGun: 30 },
  'm-batum': { unvan: 'Batum Trade LLC', yetkili: 'Giorgi Beridze', telefon: '+995 555 01 04', sehir: 'Tiflis', vadeGun: 30 },
  'm-ege': { unvan: 'Ege Gıda Paz. A.Ş.', vergiDairesi: 'Manisa', vergiNo: '3320076110', yetkili: 'Deniz Ege', telefon: '0236 555 01 05', sehir: 'Manisa', vadeGun: 45 },
  'm-anka': { unvan: 'Anka Mobilya San. A.Ş.', vergiDairesi: 'Kayseri', vergiNo: '0680054419', yetkili: 'Murat Anka', telefon: '0352 555 01 08', sehir: 'Kayseri', vadeGun: 60 },
  'm-bora': { unvan: 'Bora Plastik San. Ltd. Şti.', vergiDairesi: 'Gaziantep', vergiNo: '1790033846', yetkili: 'Cem Bora', telefon: '0342 555 01 09', sehir: 'Gaziantep', vadeGun: 30 },
  't-ozyol': { unvan: 'Öz-Yol Nakliyat Ltd. Şti.', vergiDairesi: 'İzmir', vergiNo: '6920031877', yetkili: 'Osman Özyol', telefon: '0532 555 01 06', sehir: 'İzmir', vadeGun: 15 },
  't-guney': { unvan: 'Güney Lojistik A.Ş.', vergiDairesi: 'Mersin', vergiNo: '4360029915', yetkili: 'Sevgi Güney', telefon: '0324 555 01 10', sehir: 'Mersin', vadeGun: 30 },
}

export const demoCariler: CariKaydi[] = cariler.map((c) => ({ ...bosCari(), unvan: c.ad, ...ayrinti[c.id], kisaAd: c.ad, tur: c.tur, id: c.id, silindi: false }))
