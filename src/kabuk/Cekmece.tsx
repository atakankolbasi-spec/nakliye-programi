import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { tr } from '../metin/tr'
import { Simge } from './Simge'

export type KartModu = 'yeni' | 'duzenle' | 'gor'
const k = tr.kart
const ODAKLANABILIR = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
const odaklanabilirler = (kap: HTMLElement): HTMLElement[] =>
  [...kap.querySelectorAll<HTMLElement>(ODAKLANABILIR)].filter((e) => e.getClientRects().length > 0)

/**
 * Sağdan açılan kayıt kartının kabuğu: başlık, gövde, alt düğmeler.
 * Klavye odağını içeride tutar; kaydedilmemiş değişiklik varken kapatılmak istenirse sorar.
 */
export function Cekmece({ baslik, altBaslik, salt, kirli, mesgul, duzenlenebilir, kapatIstegi, genis, gonder, duzenle, kapat, children }: {
  baslik: string
  altBaslik?: string
  /** Yalnızca görüntüleme: alanlar değişmez, altta "Kapat" (ve izin varsa "Düzenle") durur. */
  salt: boolean
  /** Kaydedilmemiş değişiklik var mı. */
  kirli: boolean
  mesgul: boolean
  /** Görüntüleme modunda "Düzenle" düğmesi gösterilsin mi. */
  duzenlenebilir: boolean
  /** Dışarıdan gelen kapatma isteği (tarayıcının geri tuşu); her artışta kapatmayı dener. */
  kapatIstegi: number
  /** Çok alanlı formlar için daha geniş kart. */
  genis?: boolean
  gonder(): void
  duzenle(): void
  kapat(): void
  children: ReactNode
}) {
  const baslikId = useId()
  const kartRef = useRef<HTMLFormElement>(null)
  const uyariRef = useRef<HTMLDivElement>(null)
  /** Uyarı açılmadan önce odağın durduğu alan; düzenlemeye dönünce oraya gidilir. */
  const oncekiOdak = useRef<HTMLElement | null>(null)
  const [uyari, setUyari] = useState(false)
  const degisti = kirli && !salt

  /** Kaydedilmemiş değişiklik varsa önce sorar, yoksa kapatır. */
  const kapatmayiDene = useCallback(() => {
    if (!degisti) return kapat()
    if (uyari) return
    const odak = document.activeElement
    oncekiOdak.current = odak instanceof HTMLElement && kartRef.current?.contains(odak) ? odak : null
    setUyari(true)
  }, [degisti, uyari, kapat])
  const duzenlemeyeDon = useCallback(() => {
    setUyari(false)
    const hedef = oncekiOdak.current?.isConnected ? oncekiOdak.current : kartRef.current && odaklanabilirler(kartRef.current)[1]
    hedef?.focus()
  }, [])

  // Açılışta odak kartın içine girer (yazılabilir kartta ilk alan kendiliğinden odaklanır).
  useEffect(() => {
    const kart = kartRef.current
    if (kart && !kart.contains(document.activeElement)) odaklanabilirler(kart)[0]?.focus()
  }, [])
  // Klavye: Escape kapatmayı dener (uyarı açıksa düzenlemeye döner); sekme tuşu kartın dışına çıkamaz.
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        return uyari ? duzenlemeyeDon() : kapatmayiDene()
      }
      if (e.key !== 'Tab') return
      const kap = uyari ? uyariRef.current : kartRef.current
      if (!kap) return
      const liste = odaklanabilirler(kap)
      const [ilk, son] = [liste[0], liste[liste.length - 1]]
      if (!ilk || !son) return
      const odak = document.activeElement
      if (!(odak instanceof HTMLElement) || !kap.contains(odak)) {
        e.preventDefault()
        ;(e.shiftKey ? son : ilk).focus()
      } else if (e.shiftKey && odak === ilk) {
        e.preventDefault()
        son.focus()
      } else if (!e.shiftKey && odak === son) {
        e.preventDefault()
        ilk.focus()
      }
    }
    document.addEventListener('keydown', tus)
    return () => document.removeEventListener('keydown', tus)
  }, [uyari, kapatmayiDene, duzenlemeyeDon])
  // Sayfa yenilenir ya da kapatılırken tarayıcı da sorar.
  useEffect(() => {
    if (!degisti) return
    const cikis = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', cikis)
    return () => window.removeEventListener('beforeunload', cikis)
  }, [degisti])
  const gorulenIstek = useRef(kapatIstegi)
  useEffect(() => {
    if (kapatIstegi === gorulenIstek.current) return
    gorulenIstek.current = kapatIstegi
    kapatmayiDene()
  }, [kapatIstegi, kapatmayiDene])

  const formGonder = (e: FormEvent) => {
    e.preventDefault()
    if (!salt && !mesgul) gonder()
  }

  return (
    <>
      <div className="perde" onClick={kapatmayiDene} />
      <form ref={kartRef} className={genis ? 'cekmece genis' : 'cekmece'} role="dialog" aria-modal="true" aria-labelledby={baslikId} noValidate onSubmit={formGonder}>
        <header>
          <div>
            <h2 id={baslikId}>{baslik}</h2>
            {!salt && altBaslik && <small>{altBaslik}</small>}
          </div>
          <button type="button" className="btn kare" aria-label={k.kapat} onClick={kapatmayiDene}><Simge ad="x" /></button>
        </header>
        <div className="govde">{children}</div>
        <footer>
          {salt ? (
            <>
              <button type="button" className="btn" onClick={kapat}>{k.kapat}</button>
              {duzenlenebilir && <button type="button" className="btn gold" onClick={duzenle}>{k.duzenleDugme}</button>}
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={kapatmayiDene}>{tr.genel.vazgec}</button>
              <button type="submit" className="btn gold" disabled={mesgul}>{k.kaydet}</button>
            </>
          )}
        </footer>
        {uyari && (
          <div className="uyari-perde">
            <div ref={uyariRef} className="card uyari-kutu" role="alertdialog" aria-modal="true" aria-labelledby={`${baslikId}-ub`} aria-describedby={`${baslikId}-ua`}>
              <b id={`${baslikId}-ub`}>{k.uyariBaslik}</b>
              <p id={`${baslikId}-ua`}>{k.uyariAciklama}</p>
              <div className="uyari-dugmeler">
                <button type="button" className="btn gold" autoFocus onClick={duzenlemeyeDon}>{k.duzenlemeyeDon}</button>
                <button type="button" className="btn kirmizi" onClick={kapat}>{k.silVeKapat}</button>
              </div>
            </div>
          </div>
        )}
      </form>
    </>
  )
}
