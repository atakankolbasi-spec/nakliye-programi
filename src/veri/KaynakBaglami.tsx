import { createContext, useContext, useEffect, useState, type DependencyList, type ReactNode } from 'react'
import type { VeriKaynagi } from './kaynak'

const Baglam = createContext<VeriKaynagi | null>(null)

export function KaynakSaglayici({ kaynak, children }: { kaynak: VeriKaynagi; children: ReactNode }) {
  return <Baglam.Provider value={kaynak}>{children}</Baglam.Provider>
}

export function useKaynak(): VeriKaynagi {
  const k = useContext(Baglam)
  if (!k) throw new Error('KaynakSaglayici eksik')
  return k
}

export type Yukleme<T> = { durum: 'yukleniyor' } | { durum: 'hata' } | { durum: 'hazir'; veri: T }

/** Kaynaktan veri çeker; bağımlılık değişince yeniler, eski yanıtı yok sayar. */
export function useVeri<T>(getir: (k: VeriKaynagi) => Promise<T>, bagimlilik: DependencyList): Yukleme<T> {
  const k = useKaynak()
  const [durum, setDurum] = useState<Yukleme<T>>({ durum: 'yukleniyor' })
  useEffect(() => {
    let gecerli = true
    getir(k).then(
      (veri) => gecerli && setDurum({ durum: 'hazir', veri }),
      () => gecerli && setDurum({ durum: 'hata' }),
    )
    return () => {
      gecerli = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, ...bagimlilik])
  return durum
}
