import { useId, useState, type ReactNode, type SelectHTMLAttributes } from 'react'
import { paraYaz } from '../../alan/hesap'
import type { ParaBirimi, SeferDurumu, SeferTuru } from '../../alan/tipler'
import type { CariKaydi } from '../../cari/tipler'
import type { AracKaydi, SurucuKaydi } from '../../filo/tipler'
import { Cekmece } from '../../kabuk/Cekmece'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { DURUM_SIRASI, SEFER_SINIRI, bosSefer, olcuYaz, sayiOku, sayiYaz, seferDogrula, seferToplami, type SeferHatalari } from '../../sefer/kural'
import type { SeferGirdi, SeferKaydi, YukGirdi } from '../../sefer/tipler'
import { Alan, FormHatasi } from '../giris/parcalar'

const f = tr.seferler.form
const turler: SeferTuru[] = ['yurtici', 'yurtdisi', 'transit']
const paralar: ParaBirimi[] = ['TRY', 'EUR', 'USD']
const paraAdi: Record<ParaBirimi, string> = { TRY: '₺ TL', EUR: '€ Euro', USD: '$ Dolar' }

/** Formdaki yük: sayılar yazıldığı gibi (metin) tutulur, kaydederken okunur. */
interface FormYuk {
  anahtar: string
  id?: string
  musteriId: string
  yuklemeYeri: string
  yuklemeTarihi: string
  teslimYeri: string
  teslimTarihi: string
  navlun: string
  vadeGun: string
  palet: string
  kg: string
  m3: string
  ldm: string
  gonderici: string
  alici: string
  malCinsi: string
  gondericiAdres: string
  aliciAdres: string
  ambalaj: string
}
interface Form {
  tur: SeferTuru
  durum: SeferDurumu
  paraBirimi: ParaBirimi
  kur: string
  km: string
  aracKaynak: 'ozmal' | 'tedarikci'
  cekiciId: string
  dorseId: string
  surucuId: string
  tedarikciId: string
  tedPlaka: string
  tedSurucu: string
  alisNavlunu: string
  yakit: string
  yol: string
  surucuMasraf: string
  diger: string
  not: string
  yukler: FormYuk[]
}
let sayac = 0
const yukForm = (y: YukGirdi): FormYuk => ({
  anahtar: `y${++sayac}`, id: y.id, musteriId: y.musteriId, yuklemeYeri: y.yuklemeYeri, yuklemeTarihi: y.yuklemeTarihi, teslimYeri: y.teslimYeri, teslimTarihi: y.teslimTarihi,
  navlun: sayiYaz(y.navlun), vadeGun: String(y.vadeGun), palet: sayiYaz(y.palet), kg: sayiYaz(y.kg), m3: sayiYaz(y.m3), ldm: sayiYaz(y.ldm),
  gonderici: y.gonderici, alici: y.alici, malCinsi: y.malCinsi, gondericiAdres: y.gondericiAdres, aliciAdres: y.aliciAdres, ambalaj: y.ambalaj,
})
const formKur = (g: SeferGirdi): Form => ({
  tur: g.tur, durum: g.durum, paraBirimi: g.paraBirimi, kur: g.paraBirimi === 'TRY' ? '' : sayiYaz(g.kur), km: sayiYaz(g.km),
  aracKaynak: g.aracKaynak, cekiciId: g.cekiciId, dorseId: g.dorseId, surucuId: g.surucuId, tedarikciId: g.tedarikciId, tedPlaka: g.tedPlaka, tedSurucu: g.tedSurucu,
  alisNavlunu: sayiYaz(g.alisNavlunu), yakit: sayiYaz(g.masraf.yakit), yol: sayiYaz(g.masraf.yol), surucuMasraf: sayiYaz(g.masraf.surucu), diger: sayiYaz(g.masraf.diger),
  not: g.not, yukler: g.yukler.map(yukForm),
})
/** Formu kayıt biçimine çevirir. Okunamayan sayı NaN kalır; doğrulama onu yakalar. */
export const formdanGirdi = (x: Form): SeferGirdi => ({
  tur: x.tur, durum: x.durum, paraBirimi: x.paraBirimi, kur: x.paraBirimi === 'TRY' ? 1 : sayiOku(x.kur, true), km: x.km.trim() === '' ? null : sayiOku(x.km),
  aracKaynak: x.aracKaynak, cekiciId: x.cekiciId, dorseId: x.dorseId, surucuId: x.surucuId, tedarikciId: x.tedarikciId, tedPlaka: x.tedPlaka, tedSurucu: x.tedSurucu,
  alisNavlunu: sayiOku(x.alisNavlunu), masraf: { yakit: sayiOku(x.yakit), yol: sayiOku(x.yol), surucu: sayiOku(x.surucuMasraf), diger: sayiOku(x.diger) }, not: x.not,
  yukler: x.yukler.map((y) => ({
    ...(y.id ? { id: y.id } : {}), musteriId: y.musteriId, yuklemeYeri: y.yuklemeYeri, yuklemeTarihi: y.yuklemeTarihi, teslimYeri: y.teslimYeri, teslimTarihi: y.teslimTarihi,
    navlun: sayiOku(y.navlun), vadeGun: y.vadeGun.trim() === '' ? 30 : sayiOku(y.vadeGun), palet: sayiOku(y.palet), kg: sayiOku(y.kg), m3: sayiOku(y.m3, true), ldm: sayiOku(y.ldm, true),
    gonderici: y.gonderici, alici: y.alici, malCinsi: y.malCinsi, gondericiAdres: y.gondericiAdres, aliciAdres: y.aliciAdres, ambalaj: y.ambalaj,
  })),
})
/** Hesap için: okunamayan sayıları sıfır sayar (yazarken toplamlar kaybolmasın). */
const guvenli = (n: number): number => (Number.isFinite(n) ? n : 0)

function Secim({ etiket, hata, children, ...ozellik }: { etiket: string; hata?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className="girdi">
      <label htmlFor={id}>{etiket}</label>
      <select id={id} aria-invalid={hata ? true : undefined} aria-describedby={hata ? `${id}-h` : undefined} {...ozellik}>{children}</select>
      {hata && <small id={`${id}-h`} className="hata">{hata}</small>}
    </div>
  )
}

/** Sağdan açılan sefer formu: yeni sefer ya da düzenleme. Bir seferde birden çok müşterinin yükü olabilir. */
export function SeferKarti({ sefer, bugun, cariler, araclar, suruculer, kapatIstegi, kaydet, kapat }: {
  sefer?: SeferKaydi
  bugun: string
  cariler: CariKaydi[]
  araclar: AracKaydi[]
  suruculer: SurucuKaydi[]
  kapatIstegi: number
  kaydet(g: SeferGirdi): Promise<void>
  kapat(): void
}) {
  const id = useId()
  const [x, setX] = useState<Form>(() => formKur(sefer ?? bosSefer(bugun)))
  const [hatalar, setHatalar] = useState<SeferHatalari>({})
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [ilkHal] = useState(() => JSON.stringify(x))
  /** Belge bilgileri açık olan yükler. Yazarken kendiliğinden kapanmasın diye ayrı tutulur. */
  const [acikBelge, setAcikBelge] = useState(() => new Set(x.yukler.filter((y) => y.gonderici || y.alici || y.malCinsi || y.gondericiAdres || y.aliciAdres || y.ambalaj).map((y) => y.anahtar)))
  const kirli = JSON.stringify(x) !== ilkHal

  const temizle = () => {
    setHatalar({})
    setSunucuHatasi(null)
  }
  const yaz = <K extends keyof Form>(alan: K, deger: Form[K]) => {
    setX((o) => ({ ...o, [alan]: deger }))
    temizle()
  }
  const yukYaz = <K extends keyof FormYuk>(i: number, alan: K, deger: FormYuk[K]) => {
    setX((o) => ({ ...o, yukler: o.yukler.map((y, n) => (n === i ? { ...y, [alan]: deger } : y)) }))
    temizle()
  }
  const hata = (anahtar: string) => (hatalar[anahtar] ? tr.seferler.hata[hatalar[anahtar]] : undefined)
  const yukEkle = () => {
    const son = x.yukler[x.yukler.length - 1]
    // Yeni yük, öncekinin yer ve tarihleriyle başlar: parsiyelde çoğu yük aynı güzergâhtadır.
    const yeni = yukForm({ ...bosSefer(bugun).yukler[0], ...(son ? { yuklemeYeri: son.yuklemeYeri, yuklemeTarihi: son.yuklemeTarihi, teslimYeri: son.teslimYeri, teslimTarihi: son.teslimTarihi } : {}) })
    yaz('yukler', [...x.yukler, yeni])
  }
  const gonder = async () => {
    const aday = formdanGirdi(x)
    const h = seferDogrula(aday)
    setHatalar(h)
    if (Object.keys(h).length > 0) return setSunucuHatasi(tr.seferler.formHatali)
    setMesgul(true)
    setSunucuHatasi(null)
    try {
      await kaydet(aday)
    } catch (err) {
      setSunucuHatasi(hataMetni(err))
      setMesgul(false)
    }
  }

  // Silinmiş kayıt yalnızca bu seferde zaten seçiliyse listede kalır.
  const secilebilir = <T extends { id: string; silindi: boolean }>(liste: T[], secili: string) => liste.filter((k) => !k.silindi || k.id === secili)
  const cekiciler = secilebilir(araclar.filter((a) => a.tur === 'cekici'), x.cekiciId)
  const dorseler = secilebilir(araclar.filter((a) => a.tur === 'dorse'), x.dorseId)
  const surucuListesi = secilebilir(suruculer, x.surucuId)
  const tedarikciler = secilebilir(cariler.filter((c) => c.tur !== 'musteri'), x.tedarikciId)
  const musteriler = (secili: string) => secilebilir(cariler.filter((c) => c.tur !== 'tedarikci' || c.id === secili), secili)
  const cariAdi = (c: CariKaydi) => c.kisaAd || c.unvan
  const aracAdi = (a: AracKaydi) => `${a.plaka}${a.durum === 'bakimda' ? ` ${f.bakimda}` : ''}`

  const girdi = formdanGirdi(x)
  const toplam = seferToplami({
    ...girdi, alisNavlunu: guvenli(girdi.alisNavlunu),
    masraf: { yakit: guvenli(girdi.masraf.yakit), yol: guvenli(girdi.masraf.yol), surucu: guvenli(girdi.masraf.surucu), diger: guvenli(girdi.masraf.diger) },
    yukler: girdi.yukler.map((y) => ({ ...y, navlun: guvenli(y.navlun), palet: guvenli(y.palet), kg: guvenli(y.kg), m3: guvenli(y.m3), ldm: guvenli(y.ldm) })),
  })
  const tasti = toplam.palet > SEFER_SINIRI.dorsePalet || toplam.ldm > SEFER_SINIRI.dorseLdm
  const eksikler = [
    musteriler('').length === 0 && f.eksik.cari,
    x.aracKaynak === 'ozmal' && cekiciler.length === 0 && f.eksik.arac,
    x.aracKaynak === 'ozmal' && surucuListesi.length === 0 && f.eksik.surucu,
    x.aracKaynak === 'tedarikci' && tedarikciler.length === 0 && f.eksik.tedarikci,
  ].filter((m): m is string => !!m)

  const secenek = <T extends string>(etiket: string, ek: string, secenekler: T[], secili: T, yazi: Record<T, string>, sec: (t: T) => void) => (
    <div className="girdi">
      <span className="etiket" id={`${id}-${ek}`}>{etiket}</span>
      <div className="seg sigdir" role="group" aria-labelledby={`${id}-${ek}`}>
        {secenekler.map((t) => (
          <button key={t} type="button" aria-pressed={secili === t} onClick={() => sec(t)}>{yazi[t]}</button>
        ))}
      </div>
    </div>
  )
  const sayi = (etiket: string, deger: string, anahtar: string, degistir: (v: string) => void) => (
    <Alan etiket={etiket} value={deger} hata={hata(anahtar)} inputMode="decimal" autoComplete="off" onChange={(e) => degistir(e.target.value)} />
  )

  return (
    <Cekmece baslik={sefer ? `${f.duzenle} · ${sefer.no}` : f.yeni} altBaslik={f.zorunlu} salt={false} kirli={kirli} mesgul={mesgul} duzenlenebilir={false} genis
      kapatIstegi={kapatIstegi} gonder={() => void gonder()} duzenle={() => undefined} kapat={kapat}>
      {eksikler.map((m) => <p key={m} className="bilgi">{m}</p>)}
      <div className="iki">
        {secenek(f.tur, 'tur', turler, x.tur, tr.tur, (t) => yaz('tur', t))}
        {secenek(f.para, 'para', paralar, x.paraBirimi, paraAdi, (p) => yaz('paraBirimi', p))}
      </div>
      <div className="iki">
        <Secim etiket={f.durum} value={x.durum} onChange={(e) => yaz('durum', e.target.value as SeferDurumu)}>
          {DURUM_SIRASI.map((d) => <option key={d} value={d}>{tr.durum[d]}</option>)}
        </Secim>
        {x.paraBirimi !== 'TRY' && sayi(f.kur(x.paraBirimi), x.kur, 'kur', (v) => yaz('kur', v))}
      </div>

      {secenek(f.aracKaynak, 'kaynak', ['ozmal', 'tedarikci'] as const, x.aracKaynak, { ozmal: f.ozmal, tedarikci: f.tedarikci }, (k) => yaz('aracKaynak', k))}
      {x.aracKaynak === 'ozmal' ? (
        <div className="uc">
          <Secim etiket={f.cekici} value={x.cekiciId} hata={hata('cekiciId')} aria-required onChange={(e) => yaz('cekiciId', e.target.value)}>
            <option value="">{f.sec}</option>
            {cekiciler.map((a) => <option key={a.id} value={a.id}>{aracAdi(a)}</option>)}
          </Secim>
          <Secim etiket={f.dorse} value={x.dorseId} onChange={(e) => yaz('dorseId', e.target.value)}>
            <option value="">{f.dorseYok}</option>
            {dorseler.map((a) => <option key={a.id} value={a.id}>{aracAdi(a)}</option>)}
          </Secim>
          <Secim etiket={f.surucu} value={x.surucuId} hata={hata('surucuId')} aria-required onChange={(e) => yaz('surucuId', e.target.value)}>
            <option value="">{f.sec}</option>
            {surucuListesi.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
          </Secim>
        </div>
      ) : (
        <>
          <div className="iki">
            <Secim etiket={f.tedarikciCari} value={x.tedarikciId} hata={hata('tedarikciId')} aria-required onChange={(e) => yaz('tedarikciId', e.target.value)}>
              <option value="">{f.sec}</option>
              {tedarikciler.map((c) => <option key={c.id} value={c.id}>{cariAdi(c)}</option>)}
            </Secim>
            <Alan etiket={f.tedPlaka} value={x.tedPlaka} hata={hata('tedPlaka')} aria-required autoComplete="off" autoCapitalize="characters" onChange={(e) => yaz('tedPlaka', e.target.value)} />
          </div>
          <div className="iki">
            <Alan etiket={f.tedSurucu} value={x.tedSurucu} hata={hata('tedSurucu')} autoComplete="off" onChange={(e) => yaz('tedSurucu', e.target.value)} />
            {sayi(f.alis, x.alisNavlunu, 'alisNavlunu', (v) => yaz('alisNavlunu', v))}
          </div>
        </>
      )}

      <div className="bolum-basligi">
        <h3>{f.yukler} · {x.yukler.length}</h3>
        <button type="button" className="btn" disabled={x.yukler.length >= SEFER_SINIRI.yukEnCok} onClick={yukEkle}><Simge ad="plus" />{f.yukEkle}</button>
      </div>
      {hatalar.yukler && <p className="form-hata" role="alert">{tr.seferler.hata[hatalar.yukler]}</p>}
      {x.yukler.map((y, i) => {
        const a = (alan: keyof YukGirdi) => `yuk.${i}.${alan}`
        return (
          <fieldset key={y.anahtar} className="yuk-kart" style={{ ['--r' as string]: `var(--yr${i % 6})` }}>
            <legend>{f.yukNo(i + 1)}</legend>
            {x.yukler.length > 1 && (
              <button type="button" className="yuk-sil" aria-label={f.yukSil(i + 1)} title={f.yukSil(i + 1)} onClick={() => yaz('yukler', x.yukler.filter((_, n) => n !== i))}><Simge ad="trash" /></button>
            )}
            <div className="yk-ust">
              <Secim etiket={f.musteri} value={y.musteriId} hata={hata(a('musteriId'))} aria-required onChange={(e) => yukYaz(i, 'musteriId', e.target.value)}>
                <option value="">{f.sec}</option>
                {musteriler(y.musteriId).map((c) => <option key={c.id} value={c.id}>{cariAdi(c)}</option>)}
              </Secim>
              {sayi(`${f.navlun} (${x.paraBirimi === 'TRY' ? '₺' : x.paraBirimi === 'EUR' ? '€' : '$'})`, y.navlun, a('navlun'), (v) => yukYaz(i, 'navlun', v))}
            </div>
            <div className="yk-yer">
              <Alan etiket={f.yuklemeYeri} value={y.yuklemeYeri} hata={hata(a('yuklemeYeri'))} aria-required autoComplete="off" onChange={(e) => yukYaz(i, 'yuklemeYeri', e.target.value)} />
              <Alan etiket={f.yuklemeTarihi} type="date" value={y.yuklemeTarihi} hata={hata(a('yuklemeTarihi'))} onChange={(e) => yukYaz(i, 'yuklemeTarihi', e.target.value)} />
              <Alan etiket={f.teslimYeri} value={y.teslimYeri} hata={hata(a('teslimYeri'))} aria-required autoComplete="off" onChange={(e) => yukYaz(i, 'teslimYeri', e.target.value)} />
              <Alan etiket={f.teslimTarihi} type="date" value={y.teslimTarihi} hata={hata(a('teslimTarihi'))} onChange={(e) => yukYaz(i, 'teslimTarihi', e.target.value)} />
            </div>
            <div className="yk-olcu">
              {sayi(f.palet, y.palet, a('palet'), (v) => yukYaz(i, 'palet', v))}
              {sayi(f.kg, y.kg, a('kg'), (v) => yukYaz(i, 'kg', v))}
              {sayi(f.m3, y.m3, a('m3'), (v) => yukYaz(i, 'm3', v))}
              {sayi(f.ldm, y.ldm, a('ldm'), (v) => yukYaz(i, 'ldm', v))}
            </div>
            <details open={acikBelge.has(y.anahtar) || !!(hatalar[a('gonderici')] || hatalar[a('alici')] || hatalar[a('malCinsi')] || hatalar[a('vadeGun')] || hatalar[a('gondericiAdres')] || hatalar[a('aliciAdres')] || hatalar[a('ambalaj')])}
              onToggle={(e) => { const acik = e.currentTarget.open; setAcikBelge((o) => { const n = new Set(o); if (acik) n.add(y.anahtar); else n.delete(y.anahtar); return n }) }}>
              <summary>{f.belgeBilgisi}</summary>
              <div className="yk-yer">
                <Alan etiket={f.gonderici} value={y.gonderici} hata={hata(a('gonderici'))} autoComplete="off" onChange={(e) => yukYaz(i, 'gonderici', e.target.value)} />
                <Alan etiket={f.gondericiAdres} value={y.gondericiAdres} hata={hata(a('gondericiAdres'))} autoComplete="off" onChange={(e) => yukYaz(i, 'gondericiAdres', e.target.value)} />
                <Alan etiket={f.alici} value={y.alici} hata={hata(a('alici'))} autoComplete="off" onChange={(e) => yukYaz(i, 'alici', e.target.value)} />
                <Alan etiket={f.aliciAdres} value={y.aliciAdres} hata={hata(a('aliciAdres'))} autoComplete="off" onChange={(e) => yukYaz(i, 'aliciAdres', e.target.value)} />
                <Alan etiket={f.malCinsi} value={y.malCinsi} hata={hata(a('malCinsi'))} autoComplete="off" onChange={(e) => yukYaz(i, 'malCinsi', e.target.value)} />
                <Alan etiket={f.ambalaj} value={y.ambalaj} hata={hata(a('ambalaj'))} autoComplete="off" placeholder={f.ambalajOrnek} onChange={(e) => yukYaz(i, 'ambalaj', e.target.value)} />
                <Alan etiket={f.vade} value={y.vadeGun} hata={hata(a('vadeGun'))} inputMode="numeric" autoComplete="off" onChange={(e) => yukYaz(i, 'vadeGun', e.target.value)} />
              </div>
            </details>
          </fieldset>
        )
      })}

      <div className="bolum-basligi"><h3>{f.masraflar}</h3></div>
      <div className="yk-olcu">
        {sayi(f.yakit, x.yakit, 'masraf.yakit', (v) => yaz('yakit', v))}
        {sayi(f.yol, x.yol, 'masraf.yol', (v) => yaz('yol', v))}
        {sayi(f.surucuMasraf, x.surucuMasraf, 'masraf.surucu', (v) => yaz('surucuMasraf', v))}
        {sayi(f.diger, x.diger, 'masraf.diger', (v) => yaz('diger', v))}
      </div>
      <div className="iki">
        {sayi(f.km, x.km, 'km', (v) => yaz('km', v))}
        <div className="girdi">
          <label htmlFor={`${id}-not`}>{f.not}</label>
          <textarea id={`${id}-not`} rows={2} value={x.not} aria-invalid={hatalar.not ? true : undefined} onChange={(e) => yaz('not', e.target.value)} />
          {hatalar.not && <small className="hata">{tr.seferler.hata[hatalar.not]}</small>}
        </div>
      </div>

      {tasti && <p className="form-hata" data-testid="dorse-uyari">{f.dolu}</p>}
      <div className="sefer-ozet" data-testid="sefer-ozet">
        <div className={toplam.palet > SEFER_SINIRI.dorsePalet ? 'asim' : ''}><span>{f.ozet.palet}</span><b>{toplam.palet} / {SEFER_SINIRI.dorsePalet}</b></div>
        <div className={toplam.ldm > SEFER_SINIRI.dorseLdm ? 'asim' : ''}><span>{f.ozet.ldm}</span><b>{olcuYaz(toplam.ldm, 2)} / {olcuYaz(SEFER_SINIRI.dorseLdm, 2)}</b></div>
        <div><span>{f.ozet.navlun}</span><b>{paraYaz(toplam.navlun, x.paraBirimi)}</b></div>
        <div><span>{f.ozet.kar}</span><b className={toplam.kar < 0 ? 'neg' : 'altin'}>{paraYaz(toplam.kar, x.paraBirimi)}</b></div>
      </div>
      <FormHatasi metin={sunucuHatasi} />
    </Cekmece>
  )
}
