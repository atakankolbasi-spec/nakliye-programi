import { createContext, useContext, type ReactNode } from 'react'
import type { AracKaynagi, SurucuKaynagi } from './tipler'

interface Deger {
  araclar: AracKaynagi
  suruculer: SurucuKaynagi
  /** Bu kullanıcı araç ve sürücü ekleyip değiştirebilir mi (rol ve firma durumu). */
  yazabilir: boolean
  /** Sürücülerin kimlik ve ehliyet numarasını görebilir mi. */
  kimlikGorur: boolean
}
const Baglam = createContext<Deger | null>(null)

export function FiloSaglayici({ children, ...deger }: Deger & { children: ReactNode }) {
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>
}

export function useFilo(): Deger {
  const d = useContext(Baglam)
  if (!d) throw new Error('FiloSaglayici eksik')
  return d
}
