import { createContext, useContext, type ReactNode } from 'react'
import type { CariKaynagi } from './tipler'

interface Deger {
  kaynak: CariKaynagi
  /** Bu kullanıcı cari ekleyip değiştirebilir mi (rol ve firma durumu). */
  yazabilir: boolean
}
const Baglam = createContext<Deger | null>(null)

export function CariSaglayici({ kaynak, yazabilir, children }: Deger & { children: ReactNode }) {
  return <Baglam.Provider value={{ kaynak, yazabilir }}>{children}</Baglam.Provider>
}

export function useCariler(): Deger {
  const d = useContext(Baglam)
  if (!d) throw new Error('CariSaglayici eksik')
  return d
}
