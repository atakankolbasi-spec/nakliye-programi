import type { Arac, Cari, Masraf, Sefer, SeferDurumu, SeferTuru, Surucu, Yuk } from '../alan/tipler'

/** Demo verisinin "bugün"ü. Bütün örnek tarihler buna göre yazılmıştır. */
export const DEMO_BUGUN = '2026-12-26'
export const DEMO_FIRMA = { ad: 'ÖRNEK LOJİSTİK A.Ş.', kullanici: 'Ahmet Yıldız', rol: 'Yönetici', adres: 'Ostim OSB 12. Cad. No 4 Ankara', telefon: '0312 555 01 01' }

export const cariler: Cari[] = [
  { id: 'm-aras', ad: 'Aras Tekstil', tur: 'musteri' },
  { id: 'm-demir', ad: 'Demir Çelik San.', tur: 'musteri' },
  { id: 'm-nova', ad: 'Nova Kimya', tur: 'musteri' },
  { id: 'm-batum', ad: 'Batum Trade', tur: 'musteri' },
  { id: 'm-ege', ad: 'Ege Gıda', tur: 'musteri' },
  { id: 'm-anka', ad: 'Anka Mobilya', tur: 'musteri' },
  { id: 'm-bora', ad: 'Bora Plastik', tur: 'musteri' },
  { id: 't-ozyol', ad: 'Öz-Yol Nakliyat', tur: 'tedarikci' },
  { id: 't-guney', ad: 'Güney Lojistik', tur: 'tedarikci' },
]

const cekiciPlakalari = [
  '34 ABC 123', '41 KLM 77', '33 TRN 45', '16 EGE 08', '06 ANK 61', '34 XYZ 890',
  '35 IZM 35', '01 ADN 01', '27 GZT 27', '34 MRM 34', '42 KNY 42', '55 SMS 55',
]
const dorsePlakalari = [
  '34 DRS 456', '41 DRS 12', '33 DRS 90', '16 DRS 33', '06 DRS 07', '34 DRS 221',
  '35 DRS 35', '01 DRS 01', '27 DRS 27', '34 DRS 340', '42 DRS 42', '55 DRS 55',
]
const surucuAdlari = [
  'Mehmet Yılmaz', 'Ali Kaya', 'Hüseyin Demir', 'Serkan Aksoy', 'Murat Şahin', 'Emre Arslan',
  'Osman Polat', 'Yusuf Aydın', 'Kemal Öztürk', 'Burak Doğan', 'Cem Kılıç', 'Tolga Güneş',
]
// Elle yazılmış 8 seferde kullanılan çekiciler: 0,1,2,3,4,5. Açık seferde olanlar "seferde".
const seferdeki = new Set([0, 1, 2])
export const araclar: Arac[] = [
  ...cekiciPlakalari.map((plaka, i): Arac => ({
    id: `c${i}`, plaka, tur: 'cekici', durum: seferdeki.has(i) ? 'seferde' : i >= 10 ? 'bakimda' : 'musait',
  })),
  ...dorsePlakalari.map((plaka, i): Arac => ({
    id: `d${i}`, plaka, tur: 'dorse', durum: seferdeki.has(i) ? 'seferde' : i >= 10 ? 'bakimda' : 'musait',
  })),
]
export const suruculer: Surucu[] = surucuAdlari.map((ad, i) => ({ id: `s${i}`, ad }))

const yuk = (
  id: string, musteriId: string, yuklemeYeri: string, yuklemeTarihi: string,
  teslimYeri: string, teslimTarihi: string, navlun: number, vadeGun = 30,
  /** Ölçüler: palet, kg, m³, LDM. */
  olcu?: [number, number, number, number],
): Yuk => ({
  id, musteriId, yuklemeYeri, yuklemeTarihi, teslimYeri, teslimTarihi, navlun, vadeGun,
  ...(olcu ? { palet: olcu[0], kg: olcu[1], m3: olcu[2], ldm: olcu[3] } : {}),
})

const masraf = (yakit: number, yol: number, surucu: number, diger = 0): Masraf[] =>
  [
    { tur: 'yakit' as const, tutar: yakit },
    { tur: 'yol' as const, tutar: yol },
    { tur: 'surucu' as const, tutar: surucu },
    { tur: 'diger' as const, tutar: diger },
  ].filter((m) => m.tutar > 0)

const EUR = 36
const USD = 33

/** Onaylanan ekran örneklerindeki 8 sefer, aynı değerlerle. */
const elle: Sefer[] = [
  {
    id: 'S-2412', no: 'S-2412', tur: 'yurtdisi', durum: 'yolda', paraBirimi: 'EUR', kur: EUR, km: 1950,
    yukler: [yuk('S-2412-1', 'm-aras', 'İstanbul', '2026-12-28', 'Münih', '2027-01-02', 3400, 30, [33, 14500, 79, 13.2])],
    masraflar: masraf(1300, 450, 500), arac: { kaynak: 'ozmal', cekiciId: 'c0', dorseId: 'd0', surucuId: 's0' },
  },
  {
    id: 'S-2411', no: 'S-2411', tur: 'yurtici', durum: 'yuklendi', paraBirimi: 'TRY', kur: 1, km: 1100,
    yukler: [yuk('S-2411-1', 'm-demir', 'Kocaeli', '2026-12-27', 'Gaziantep', '2026-12-28', 62000, 30, [26, 21000, 60, 10.4])],
    masraflar: masraf(29000, 4600, 10000), arac: { kaynak: 'ozmal', cekiciId: 'c1', dorseId: 'd1', surucuId: 's1' },
  },
  {
    id: 'S-2410', no: 'S-2410', tur: 'yurtici', durum: 'yolda', paraBirimi: 'TRY', kur: 1, km: 580,
    yukler: [
      yuk('S-2410-1', 'm-nova', 'İzmir', '2026-12-26', 'Ankara', '2026-12-27', 12000, 30, [10, 6500, 22, 4]),
      yuk('S-2410-2', 'm-bora', 'Manisa', '2026-12-26', 'Ankara', '2026-12-27', 15500, 45, [12, 8000, 28, 4.8]),
      yuk('S-2410-3', 'm-anka', 'Uşak', '2026-12-26', 'Ankara', '2026-12-27', 14000, 15, [8, 5200, 18, 3.2]),
    ],
    masraflar: masraf(0, 0, 0, 1750),
    arac: { kaynak: 'tedarikci', tedarikciId: 't-ozyol', plaka: '35 OZY 10', surucuAdi: 'Hasan Çelik', alisNavlunu: 30000 },
  },
  {
    id: 'S-2409', no: 'S-2409', tur: 'transit', durum: 'planlandi', paraBirimi: 'USD', kur: USD, km: 1500,
    yukler: [yuk('S-2409-1', 'm-batum', 'Mersin', '2026-12-26', 'Tiflis', '2026-12-31', 4200, 30, [24, 18500, 55, 9.6])],
    masraflar: masraf(1400, 400, 500), arac: { kaynak: 'ozmal', cekiciId: 'c2', dorseId: 'd2', surucuId: 's2' },
  },
  {
    id: 'S-2408', no: 'S-2408', tur: 'yurtici', durum: 'teslim_edildi', paraBirimi: 'TRY', kur: 1, km: 1050,
    yukler: [yuk('S-2408-1', 'm-ege', 'Bursa', '2026-12-24', 'Trabzon', '2026-12-25', 58000, 30, [30, 20500, 70, 12])],
    masraflar: masraf(24000, 3700, 9000), arac: { kaynak: 'ozmal', cekiciId: 'c3', dorseId: 'd3', surucuId: 's3' },
  },
  {
    id: 'S-2407', no: 'S-2407', tur: 'yurtici', durum: 'fatura_bekliyor', paraBirimi: 'TRY', kur: 1, km: 450,
    yukler: [yuk('S-2407-1', 'm-nova', 'Ankara', '2026-12-23', 'İstanbul', '2026-12-24', 34000, 30, [18, 9800, 40, 7.2])],
    masraflar: masraf(15000, 3100, 7000), arac: { kaynak: 'ozmal', cekiciId: 'c4', dorseId: 'd4', surucuId: 's4' },
  },
  {
    id: 'S-2406', no: 'S-2406', tur: 'yurtdisi', durum: 'teslim_edildi', paraBirimi: 'EUR', kur: EUR, km: 2200,
    yukler: [yuk('S-2406-1', 'm-aras', 'İstanbul', '2026-12-22', 'Milano', '2026-12-27', 3900, 30, [32, 16000, 76, 12.8])],
    masraflar: masraf(1500, 480, 600), arac: { kaynak: 'ozmal', cekiciId: 'c5', dorseId: 'd5', surucuId: 's5' },
  },
  {
    id: 'S-2405', no: 'S-2405', tur: 'yurtici', durum: 'fatura_bekliyor', paraBirimi: 'TRY', kur: 1, km: 350,
    yukler: [yuk('S-2405-1', 'm-demir', 'Adana', '2026-12-22', 'Konya', '2026-12-23', 27500, 30, [20, 23000, 44, 8])],
    masraflar: masraf(0, 0, 0, 2300),
    arac: { kaynak: 'tedarikci', tedarikciId: 't-guney', plaka: '01 GNY 22', surucuAdi: 'İsmail Koç', alisNavlunu: 20000 },
  },
]

interface Hat {
  tur: SeferTuru
  nereden: string
  nereye: string
  km: number
  gun: number
  /** Seferin para biriminde navlun. */
  navlun: number
  musteri: string
  agirlik: number
}
const hatlar: Hat[] = [
  { tur: 'yurtdisi', nereden: 'İstanbul', nereye: 'Münih', km: 1950, gun: 5, navlun: 3400, musteri: 'm-aras', agirlik: 7 },
  { tur: 'yurtici', nereden: 'Kocaeli', nereye: 'Gaziantep', km: 1100, gun: 1, navlun: 62000, musteri: 'm-demir', agirlik: 6 },
  { tur: 'yurtici', nereden: 'İzmir', nereye: 'Ankara', km: 580, gun: 1, navlun: 41500, musteri: 'm-nova', agirlik: 5 },
  { tur: 'transit', nereden: 'Mersin', nereye: 'Tiflis', km: 1500, gun: 5, navlun: 4200, musteri: 'm-batum', agirlik: 4 },
  { tur: 'yurtici', nereden: 'Bursa', nereye: 'Trabzon', km: 1050, gun: 1, navlun: 58000, musteri: 'm-ege', agirlik: 3 },
  { tur: 'yurtici', nereden: 'Ankara', nereye: 'İstanbul', km: 450, gun: 1, navlun: 34000, musteri: 'm-nova', agirlik: 2 },
  { tur: 'yurtdisi', nereden: 'İstanbul', nereye: 'Milano', km: 2200, gun: 5, navlun: 3900, musteri: 'm-aras', agirlik: 2 },
  { tur: 'yurtici', nereden: 'Adana', nereye: 'Konya', km: 350, gun: 1, navlun: 27500, musteri: 'm-demir', agirlik: 2 },
  { tur: 'yurtici', nereden: 'İstanbul', nereye: 'Antalya', km: 700, gun: 1, navlun: 39000, musteri: 'm-anka', agirlik: 2 },
  { tur: 'yurtici', nereden: 'Denizli', nereye: 'Samsun', km: 950, gun: 1, navlun: 52000, musteri: 'm-bora', agirlik: 1 },
]

/** Sabit tohumlu sözde rastgele sayı üreteci: aynı veri her çalıştırmada aynıdır. */
function uretec(tohum: number) {
  let s = tohum
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const gunEkle = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const yuvarla = (n: number, adim: number) => Math.round(n / adim) * adim

/** Ocak–Aralık 2026 arası geçmiş seferler; grafikleri doldurur. Aylık adet zamanla artar. */
function uret(): Sefer[] {
  const r = uretec(20261226)
  const havuz = hatlar.flatMap((h) => Array<Hat>(h.agirlik).fill(h))
  const aylikAdet = [8, 8, 9, 10, 10, 11, 12, 12, 11, 12, 13, 7]
  const sonuc: Sefer[] = []
  let sira = 2404 - aylikAdet.reduce((a, b) => a + b, 0) + 1
  aylikAdet.forEach((adet, ay) => {
    // Aralık'ta elle yazılan seferlerden önceki günler: 1–21.
    const sonGun = ay === 11 ? 21 : 27
    for (let i = 0; i < adet; i++) {
      const h = havuz[Math.floor(r() * havuz.length)]
      const gun = 1 + Math.floor(((i + r()) / adet) * sonGun)
      const yukleme = `2026-${String(ay + 1).padStart(2, '0')}-${String(Math.min(gun, sonGun)).padStart(2, '0')}`
      const doviz = h.tur !== 'yurtici'
      const navlun = yuvarla(h.navlun * (0.9 + r() * 0.2), doviz ? 50 : 500)
      const tedarikci = h.tur === 'yurtici' && r() < 0.2
      const no = `S-${sira++}`
      const arac = Math.floor(r() * 10)
      const giderOrani = 0.62 + r() * 0.14
      const gider = navlun * giderOrani
      const durum: SeferDurumu = ay === 11 && r() < 0.5 ? 'fatura_bekliyor' : 'kapandi'
      sonuc.push({
        id: no, no, tur: h.tur, durum,
        paraBirimi: h.tur === 'yurtici' ? 'TRY' : h.tur === 'yurtdisi' ? 'EUR' : 'USD',
        kur: h.tur === 'yurtici' ? 1 : h.tur === 'yurtdisi' ? EUR : USD,
        km: h.km,
        yukler: [yuk(`${no}-1`, h.musteri, h.nereden, yukleme, h.nereye, gunEkle(yukleme, h.gun), navlun)],
        masraflar: tedarikci
          ? masraf(0, 0, 0, yuvarla(gider * 0.08, doviz ? 10 : 100))
          : masraf(
              yuvarla(gider * 0.6, doviz ? 10 : 100), yuvarla(gider * 0.18, doviz ? 10 : 100),
              yuvarla(gider * 0.22, doviz ? 10 : 100),
            ),
        arac: tedarikci
          ? {
              kaynak: 'tedarikci', tedarikciId: r() < 0.5 ? 't-ozyol' : 't-guney',
              plaka: `0${1 + Math.floor(r() * 8)} TDR ${10 + Math.floor(r() * 89)}`,
              surucuAdi: surucuAdlari[Math.floor(r() * surucuAdlari.length)],
              alisNavlunu: yuvarla(gider * 0.92, 100),
            }
          : { kaynak: 'ozmal', cekiciId: `c${arac}`, dorseId: `d${arac}`, surucuId: `s${arac}` },
      })
    }
  })
  return sonuc
}

export const seferler: Sefer[] = [...elle, ...uret()]
