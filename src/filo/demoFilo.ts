import { araclar, suruculer } from '../veri/demoVeri'
import { bosArac, bosSurucu } from './kural'
import type { AracKaydi, SurucuKaydi } from './tipler'

/** Örnek veri gezintisindeki araç ve sürücülerin ayrıntıları. Hepsi uydurmadır. */
const cekiciler: [string, string, number][] = [
  ['Mercedes-Benz', 'Actros 1848', 2022], ['Volvo', 'FH 460', 2021], ['Scania', 'R 450', 2020], ['DAF', 'XF 480', 2023],
  ['MAN', 'TGX 18.470', 2019], ['Ford Trucks', 'F-MAX 500', 2022], ['Renault', 'T 480', 2021], ['Mercedes-Benz', 'Actros 1845', 2018],
  ['Volvo', 'FH 500', 2023], ['Scania', 'S 500', 2022], ['Iveco', 'S-Way 490', 2020], ['MAN', 'TGX 18.510', 2021],
]
const dorseler: [string, string, number, string][] = [
  ['Tırsan', 'Perdeli Maxima', 2021, 'Tenteli'], ['Krone', 'Profi Liner', 2020, 'Tenteli'], ['Schmitz', 'S.KO Cool', 2022, 'Frigorifik'],
  ['Tırsan', 'Kässbohrer', 2019, 'Lowbed'], ['Kögel', 'Cargo', 2021, 'Tenteli'], ['Krone', 'Cool Liner', 2023, 'Frigorifik'],
  ['Otokar', 'Fruehauf', 2020, 'Tenteli'], ['Schmitz', 'S.CS Mega', 2018, 'Mega'], ['Tırsan', 'Konteyner Taşıyıcı', 2022, 'Konteyner'],
  ['Kögel', 'Mega', 2021, 'Mega'], ['Krone', 'Profi Liner', 2019, 'Tenteli'], ['Serin', 'Damper', 2020, 'Damperli'],
]

export const demoAraclar: AracKaydi[] = araclar.map((a) => {
  const i = Number(a.id.slice(1))
  const [marka, model, modelYili, dorseTipi = ''] = (a.tur === 'cekici' ? cekiciler[i] : dorseler[i]) ?? ['', '', 2020]
  return {
    ...bosArac(), id: a.id, tur: a.tur, plaka: a.plaka, marka, model, modelYili, dorseTipi,
    durum: a.durum === 'bakimda' ? 'bakimda' : 'musait', not: a.durum === 'bakimda' ? 'Periyodik bakımda.' : '', silindi: false,
  }
})

export const demoSuruculer: SurucuKaydi[] = suruculer.map((s, i) => ({
  ...bosSurucu(), id: s.id, ad: s.ad, telefon: `05${30 + i} 555 01 ${String(10 + i * 3).padStart(2, '0')}`,
  tcNo: `1000000${String(1000 + i * 37)}`, ehliyetNo: `E-${440000 + i * 113}`, not: i % 4 === 0 ? 'Yurt dışı seferlerine çıkar; vizesi var.' : '', silindi: false,
}))
