import { createContext, useContext } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { tr } from '../metin/tr'
import { useOturum } from '../oturum/OturumBaglami'
import { denemeDurumu, yerelBugun } from '../oturum/yetki'
import { UstMenu } from './UstMenu'

const KokBaglami = createContext('')
/** Sayfa bağlantılarının başına gelen kök: örnek veri gezintisinde '/demo', uygulamada ''. */
export const useKok = () => useContext(KokBaglami)

export function Kabuk({ kok = '', demo = false }: { kok?: string; demo?: boolean }) {
  const { oturum } = useOturum()
  const firma = demo ? null : (oturum?.firma ?? null)
  const durum = firma ? denemeDurumu(firma, yerelBugun()) : null
  return (
    <KokBaglami.Provider value={kok}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="altin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3d4" />
            <stop offset=".38" stopColor="#e9c68c" />
            <stop offset=".7" stopColor="#b98a4a" />
            <stop offset="1" stopColor="#f3dcae" />
          </linearGradient>
        </defs>
      </svg>
      <UstMenu demo={demo} />
      {demo && (
        <div className="serit">
          {tr.demo.serit}
          <Link to="/kayit">{tr.demo.hesapAc}</Link>
        </div>
      )}
      {durum?.saltOkunur && (
        <div className="serit uyari" role="status">
          {firma?.durum === 'durduruldu' ? tr.hesap.durdurulduAciklama : tr.hesap.saltOkunur}
        </div>
      )}
      <main className="wrap">
        <Outlet />
      </main>
    </KokBaglami.Provider>
  )
}
