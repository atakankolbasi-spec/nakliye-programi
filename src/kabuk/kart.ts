import { useCallback, useEffect, useRef, useState } from 'react'
import type { KartModu } from './Cekmece'

/**
 * Liste sayfasındaki kayıt kartının durumu: hangi kayıt, hangi modda açık.
 * Kart kapanınca klavye odağı kartı açan düğmeye döner; kart açıkken tarayıcının geri tuşu
 * sayfadan çıkmaz, kartı kapatmayı dener (değişiklik varsa kart sorar).
 */
export function useKart<T>() {
  const [kart, setKart] = useState<{ mod: KartModu; kayit?: T } | null>(null)
  const tetikleyen = useRef<HTMLElement | null>(null)
  /** "Yeni" düğmesi: kartı açan düğme kaybolduysa odak buraya döner. */
  const yeniDugme = useRef<HTMLButtonElement>(null)
  const [kapatIstegi, setKapatIstegi] = useState(0)
  const acik = kart !== null
  const ac = (mod: KartModu, kayit?: T) => {
    if (!acik) tetikleyen.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setKart({ mod, kayit })
  }
  const odakDon = useCallback(() => {
    const hedef = tetikleyen.current?.isConnected ? tetikleyen.current : yeniDugme.current
    hedef?.focus()
  }, [])
  const kapat = useCallback(() => setKart(null), [])
  /** Kayıttan sonra liste yenilenince kartı açan düğme kaybolduysa odağı "Yeni" düğmesine verir. */
  const odakYoksaDon = useCallback(() => {
    if (!document.activeElement || document.activeElement === document.body) requestAnimationFrame(odakDon)
  }, [odakDon])
  useEffect(() => {
    if (!acik) return
    const isaretle = () => window.history.pushState({ ...(window.history.state as object | null), kayitKarti: true }, '')
    const geri = () => {
      isaretle()
      setKapatIstegi((n) => n + 1)
    }
    isaretle()
    window.addEventListener('popstate', geri)
    return () => {
      window.removeEventListener('popstate', geri)
      if ((window.history.state as { kayitKarti?: boolean } | null)?.kayitKarti) window.history.back()
      odakDon()
    }
  }, [acik, odakDon])
  return { kart, ac, kapat, kapatIstegi, yeniDugme, odakYoksaDon }
}
