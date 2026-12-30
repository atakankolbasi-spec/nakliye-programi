// Excel'den toplu aktarım: Excel'den kopyalanıp yapıştırılan tablo ya da CSV dosyası okunur,
// başlıklar tanınır, satırlar denetlenir. Hatalı satır aktarılmaz; neden aktarılmadığı satır satır bildirilir.

/** Metni satır ve hücrelere ayırır. Ayırıcı kendiliğinden bulunur: sekme (Excel'den yapıştırma), ; ya da , */
export function tabloOku(metin) {
  const m = String(metin ?? '').replace(/^\uFEFF/, '')
  const ilk = m.split(/\r?\n/, 1)[0] ?? ''
  const say = (c) => { let n = 0, tirnak = false; for (const h of ilk) { if (h === '"') tirnak = !tirnak; else if (h === c && !tirnak) n++ } return n }
  const ayirici = ['\t', ';', ','].map((c) => [c, say(c)]).sort((a, b) => b[1] - a[1])[0]
  const a = ayirici[1] > 0 ? ayirici[0] : '\t'
  const satirlar = []
  let hucre = '', satir = [], tirnak = false
  for (let i = 0; i < m.length; i++) {
    const h = m[i]
    if (tirnak) {
      if (h === '"' && m[i + 1] === '"') { hucre += '"'; i++ }
      else if (h === '"') tirnak = false
      else hucre += h
    } else if (h === '"' && hucre === '') tirnak = true
    else if (h === a) { satir.push(hucre); hucre = '' }
    else if (h === '\n' || h === '\r') {
      if (h === '\r' && m[i + 1] === '\n') i++
      satir.push(hucre); satirlar.push(satir); satir = []; hucre = ''
    } else hucre += h
  }
  if (hucre !== '' || satir.length) { satir.push(hucre); satirlar.push(satir) }
  return satirlar.map((s) => s.map((x) => x.trim())).filter((s) => s.some((x) => x !== ''))
}

const sade = (s) => String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]/g, '')
const plaka = (s) => String(s).toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim()

/** GG.AA.YYYY, GG/AA/YYYY ya da YYYY-AA-GG → YYYY-AA-GG; boşsa null; geçersizse undefined. */
export function tarihOku(s) {
  const t = String(s ?? '').trim()
  if (t === '') return null
  const m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/) ?? t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!m) return undefined
  const [y, a, g] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]]
  const d = new Date(Date.UTC(+y, +a - 1, +g))
  if (d.getUTCFullYear() !== +y || d.getUTCMonth() !== +a - 1 || d.getUTCDate() !== +g) return undefined
  return d.toISOString().slice(0, 10)
}

/** 24.000 · 24000 · 24.000,50 · 24,5 → sayı; boşsa null; geçersizse undefined. */
export function sayiOku(s) {
  const t = String(s ?? '').trim().replace(/\s/g, '')
  if (t === '') return null
  const n = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.'))
    : /^-?\d+(,\d+)?$/.test(t) ? Number(t.replace(',', '.'))
    : /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
  return Number.isFinite(n) ? n : undefined
}

// Her tür için alanlar: ad, tanınan başlıklar, tür ve zorunluluk.
export const SEMALAR = {
  araclar: { anahtar: 'plaka', alanlar: [
    { ad: 'plaka', basliklar: ['plaka', 'çekici', 'çekici plaka', 'araç plakası'], zorunlu: true, tur: 'plaka', en: [4, 15] },
    { ad: 'dorse_plaka', basliklar: ['dorse', 'dorse plaka', 'römork'], tur: 'plaka', en: [0, 15] },
    { ad: 'kapasite_kg', basliklar: ['kapasite', 'kapasite kg', 'taşıma kapasitesi'], tur: 'sayi', aralik: [0, 100000] },
    { ad: 'muayene', basliklar: ['muayene', 'muayene tarihi', 'muayene bitiş'], tur: 'tarih' },
    { ad: 'sigorta', basliklar: ['sigorta', 'sigorta bitiş', 'trafik sigortası'], tur: 'tarih' },
  ] },
  suruculer: { anahtar: 'ad', alanlar: [
    { ad: 'ad', basliklar: ['ad', 'ad soyad', 'sürücü', 'sürücü adı', 'isim'], zorunlu: true, tur: 'metin', en: [2, 120] },
    { ad: 'telefon', basliklar: ['telefon', 'cep', 'gsm'], tur: 'metin', en: [0, 30] },
    { ad: 'ehliyet', basliklar: ['ehliyet', 'ehliyet sınıfı'], tur: 'metin', en: [0, 20] },
    { ad: 'ehliyet_bitis', basliklar: ['ehliyet bitiş', 'ehliyet tarihi'], tur: 'tarih' },
    { ad: 'saglik_bitis', basliklar: ['sağlık', 'sağlık bitiş', 'psikoteknik', 'psikoteknik bitiş'], tur: 'tarih' },
  ] },
  musteriler: { anahtar: 'ad', alanlar: [
    { ad: 'ad', basliklar: ['ad', 'unvan', 'müşteri', 'müşteri adı', 'firma', 'firma adı'], zorunlu: true, tur: 'metin', en: [2, 160] },
    { ad: 'sehir', basliklar: ['şehir', 'il'], tur: 'metin', en: [0, 80] },
    { ad: 'vergi_no', basliklar: ['vergi no', 'vergi numarası', 'vkn', 'tckn'], tur: 'metin', en: [0, 20] },
    { ad: 'vade_gun', basliklar: ['vade', 'vade gün', 'vade günü'], tur: 'sayi', aralik: [0, 365], tam: true },
  ] },
}

/**
 * @param {keyof typeof SEMALAR} tur @param {string} metin
 * @param {string[]} [mevcut] programda zaten kayıtlı olan anahtarlar (plaka ya da ad)
 * @returns {{ kayitlar: Record<string, unknown>[], hatalar: { satir: number, alan: string, neden: string, deger: string }[],
 *             taninmayan: string[], toplam: number }}
 */
export function aktarimHazirla(tur, metin, mevcut = []) {
  const sema = SEMALAR[tur]
  if (!sema) throw new Error('gecersiz_tur')
  const tablo = tabloOku(metin)
  if (tablo.length === 0) return { kayitlar: [], hatalar: [{ satir: 0, alan: '', neden: 'bos', deger: '' }], taninmayan: [], toplam: 0 }
  const basliklar = tablo[0]
  const sutun = new Map()
  const taninmayan = []
  basliklar.forEach((b, i) => {
    const alan = sema.alanlar.find((a) => [a.ad, ...a.basliklar].some((x) => sade(x) === sade(b)))
    if (alan && !sutun.has(alan.ad)) sutun.set(alan.ad, i)
    else if (b !== '') taninmayan.push(b)
  })
  const hatalar = []
  for (const a of sema.alanlar) if (a.zorunlu && !sutun.has(a.ad)) hatalar.push({ satir: 1, alan: a.ad, neden: 'baslik_yok', deger: '' })
  if (hatalar.length) return { kayitlar: [], hatalar, taninmayan, toplam: tablo.length - 1 }

  const anahtarla = (v) => (sema.anahtar === 'plaka' ? plaka(v).replace(/ /g, '') : sade(v))
  const gorulen = new Set(mevcut.map(anahtarla))
  const kayitlar = []
  tablo.slice(1).forEach((satir, i) => {
    const no = i + 2 // Excel'deki satır numarası (başlık 1. satır)
    const kayit = {}
    let hatali = false
    const hata = (alan, neden, deger) => { hatalar.push({ satir: no, alan, neden, deger: String(deger ?? '') }); hatali = true }
    for (const a of sema.alanlar) {
      const ham = sutun.has(a.ad) ? (satir[sutun.get(a.ad)] ?? '') : ''
      if (ham === '') { if (a.zorunlu) hata(a.ad, 'bos', ham); continue }
      if (a.tur === 'tarih') { const t = tarihOku(ham); if (t === undefined) hata(a.ad, 'tarih', ham); else kayit[a.ad] = t }
      else if (a.tur === 'sayi') {
        const n = sayiOku(ham)
        if (n === undefined || n === null || n < a.aralik[0] || n > a.aralik[1] || (a.tam && !Number.isInteger(n))) hata(a.ad, 'sayi', ham)
        else kayit[a.ad] = n
      } else {
        const v = a.tur === 'plaka' ? plaka(ham) : ham.replace(/\s+/g, ' ')
        if (v.length < a.en[0] || v.length > a.en[1]) hata(a.ad, 'uzunluk', ham); else kayit[a.ad] = v
      }
    }
    if (hatali) return
    const k = anahtarla(kayit[sema.anahtar])
    if (gorulen.has(k)) { hatalar.push({ satir: no, alan: sema.anahtar, neden: 'tekrar', deger: String(kayit[sema.anahtar]) }); return }
    gorulen.add(k)
    kayitlar.push(kayit)
  })
  return { kayitlar, hatalar, taninmayan, toplam: tablo.length - 1 }
}
