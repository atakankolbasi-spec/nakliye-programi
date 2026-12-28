import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Simge } from '../../../kabuk/Simge'
import { tr } from '../../../metin/tr'
import { hataMetni } from '../../../oturum/hataMetni'
import { FIRMA_SINIRI } from '../../../oturum/yetki'
import { seferBelgesi, type BelgeAdlari, type BelgeFirmasi } from '../../../sefer/belge'
import type { SeferKaydi } from '../../../sefer/tipler'
import { Cmr } from './Cmr'
import { Ladelist } from './Ladelist'

export type BelgeTuru = 'ladelist' | 'cmr'
const b = tr.seferler.belge
/** A4 kâğıdın ekran genişliği (96 dpi): yatay 297 mm, dikey 210 mm. */
const KAGIT_PX: Record<BelgeTuru, number> = { ladelist: 1122.5, cmr: 793.7 }

/**
 * Seferin belgeleri: ekranda önizleme, yazdırma (ya da tarayıcının "PDF olarak kaydet" seçeneği).
 * Yazdırırken yalnızca kâğıtlar basılır; program ekranı ve düğmeler basılmaz.
 */
export function Evrak({ sefer, ilk, adlar, firma, firmaKaydet, kapat }: {
  sefer: SeferKaydi
  ilk: BelgeTuru
  adlar: BelgeAdlari
  firma: BelgeFirmasi
  /** Yalnızca yönetici için verilir: belge başlığındaki adres ve telefonu kaydeder. */
  firmaKaydet?(adres: string, telefon: string): Promise<void>
  kapat(): void
}) {
  const [tur, setTur] = useState<BelgeTuru>(ilk)
  const [navlun, setNavlun] = useState(true)
  const [olcek, setOlcek] = useState(1)
  const [baslik, setBaslik] = useState<{ adres: string; telefon: string } | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState('')
  const govde = useRef<HTMLDivElement>(null)
  const kapatDugme = useRef<HTMLButtonElement>(null)
  const belge = seferBelgesi(sefer, adlar, b.paletAdi)
  /** Firma başlığı formu açık mı; Esc önce onu kapatır. */
  const formAcik = useRef(false)
  formAcik.current = baslik !== null

  // Kâğıt ekrana sığacak kadar küçültülür; yazdırırken gerçek boyutundadır.
  useLayoutEffect(() => {
    const kap = govde.current
    if (!kap) return
    const olc = () => setOlcek(Math.min(1, (kap.clientWidth - 24) / KAGIT_PX[tur]))
    olc()
    const g = new ResizeObserver(olc)
    g.observe(kap)
    return () => g.disconnect()
  }, [tur])
  // Yazdırma ayarı: sayfa yönü belgeye göre; program ekranı gizlenir.
  useEffect(() => {
    const stil = document.createElement('style')
    stil.textContent = `@page{size:A4 ${tur === 'ladelist' ? 'landscape' : 'portrait'};margin:0}`
    document.head.appendChild(stil)
    return () => stil.remove()
  }, [tur])
  useEffect(() => {
    document.body.classList.add('evrak-acik')
    kapatDugme.current?.focus()
    const tus = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (formAcik.current) setBaslik(null)
      else kapat()
    }
    window.addEventListener('keydown', tus)
    return () => {
      document.body.classList.remove('evrak-acik')
      window.removeEventListener('keydown', tus)
    }
  }, [kapat])

  const gonder = async (e: FormEvent) => {
    e.preventDefault()
    if (!baslik || !firmaKaydet) return
    setMesgul(true)
    setHata('')
    try {
      await firmaKaydet(baslik.adres, baslik.telefon)
      setBaslik(null)
    } catch (h) {
      setHata(hataMetni(h))
    } finally {
      setMesgul(false)
    }
  }
  return createPortal(
    <div className="evrak" role="dialog" aria-modal="true" aria-label={b.pencere(sefer.no)}>
      <div className="evrak-arac">
        <h2>{sefer.no} · {b.baslik}</h2>
        <div className="seg" role="tablist" aria-label={b.belgeSec}>
          <button type="button" role="tab" aria-selected={tur === 'ladelist'} className={tur === 'ladelist' ? 'secili' : undefined} onClick={() => setTur('ladelist')}>{b.ladelist}</button>
          <button type="button" role="tab" aria-selected={tur === 'cmr'} className={tur === 'cmr' ? 'secili' : undefined} onClick={() => setTur('cmr')}>{b.cmrSekme(sefer.yukler.length)}</button>
        </div>
        <label className="evrak-onay"><input type="checkbox" checked={navlun} onChange={(e) => setNavlun(e.target.checked)} />{b.navlunGoster}</label>
        <span className="bosluk" />
        {firmaKaydet && <button type="button" className="btn" aria-expanded={baslik !== null} onClick={() => { setHata(''); setBaslik(baslik ? null : { adres: firma.adres, telefon: firma.telefon }) }}><Simge ad="edit" />{b.firmaBasligi}</button>}
        <button type="button" className="btn gold" onClick={() => window.print()}><Simge ad="yazdir" />{b.yazdir}</button>
        <button ref={kapatDugme} type="button" className="btn kare" aria-label={b.kapat} onClick={kapat}><Simge ad="x" /></button>
      </div>
      {baslik && (
        <form className="evrak-firma" onSubmit={(e) => void gonder(e)} noValidate>
          <div className="girdi">
            <label htmlFor="ef-adres">{b.firmaAdres}</label>
            <input id="ef-adres" value={baslik.adres} maxLength={FIRMA_SINIRI.adres} autoComplete="off" onChange={(e) => setBaslik({ ...baslik, adres: e.target.value })} />
          </div>
          <div className="girdi">
            <label htmlFor="ef-tel">{b.firmaTelefon}</label>
            <input id="ef-tel" value={baslik.telefon} maxLength={FIRMA_SINIRI.telefon} autoComplete="off" inputMode="tel" onChange={(e) => setBaslik({ ...baslik, telefon: e.target.value })} />
          </div>
          <button type="submit" className="btn gold" disabled={mesgul}>{tr.kart.kaydet}</button>
          {hata && <p className="hata" role="alert">{hata}</p>}
        </form>
      )}
      <p className="evrak-ipucu">{b.ipucu}</p>
      <div className="evrak-govde" ref={govde}>
        <div className="kagit-sar" style={{ zoom: olcek }}>
          {tur === 'ladelist'
            ? <Ladelist sefer={sefer} belge={belge} firma={firma} navlun={navlun} />
            : belge.yukler.map((y) => <Cmr key={y.yuk.id} sefer={sefer} belge={belge} yuk={y} firma={firma} navlun={navlun} />)}
        </div>
      </div>
    </div>,
    document.body,
  )
}
