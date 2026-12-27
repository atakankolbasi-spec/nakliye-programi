import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Oturum, OturumKaynagi } from './tipler'

interface Deger {
  oturum: Oturum | null
  /** İlk oturum sorgusu sürüyor. */
  yukleniyor: boolean
  kaynak: OturumKaynagi
  ayarla(o: Oturum | null): void
  yenile(): Promise<void>
}
const Baglam = createContext<Deger | null>(null)

export function OturumSaglayici({ kaynak, children }: { kaynak: OturumKaynagi; children: ReactNode }) {
  const [oturum, setOturum] = useState<Oturum | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const yenile = useCallback(async () => {
    try {
      setOturum(await kaynak.mevcut())
    } catch {
      setOturum(null)
    }
  }, [kaynak])
  useEffect(() => {
    let gecerli = true
    kaynak.mevcut().then(
      (o) => gecerli && (setOturum(o), setYukleniyor(false)),
      () => gecerli && setYukleniyor(false),
    )
    return () => {
      gecerli = false
    }
  }, [kaynak])
  const deger = useMemo(() => ({ oturum, yukleniyor, kaynak, ayarla: setOturum, yenile }), [oturum, yukleniyor, kaynak, yenile])
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>
}

export function useOturum(): Deger {
  const d = useContext(Baglam)
  if (!d) throw new Error('OturumSaglayici eksik')
  return d
}
