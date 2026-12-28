import { createContext, useContext, type ReactNode } from 'react'
import type { SeferKaynagi } from './tipler'

interface Deger {
  kaynak: SeferKaynagi
  /** Bu kullanıcı sefer ekleyip değiştirebilir mi (rol ve firma durumu). */
  yazabilir: boolean
}
const Baglam = createContext<Deger | null>(null)

export function SeferSaglayici({ kaynak, yazabilir, children }: Deger & { children: ReactNode }) {
  return <Baglam.Provider value={{ kaynak, yazabilir }}>{children}</Baglam.Provider>
}

export function useSeferler(): Deger {
  const d = useContext(Baglam)
  if (!d) throw new Error('SeferSaglayici eksik')
  return d
}
