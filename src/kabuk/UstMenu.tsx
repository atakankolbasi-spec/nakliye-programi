import { NavLink } from 'react-router-dom'
import { tr, urunAdi } from '../metin/tr'
import { useVeri } from '../veri/KaynakBaglami'
import { Simge, type SimgeAdi } from './Simge'

const ogeler: { yol: string; ad: string; simge: SimgeAdi }[] = [
  { yol: '/', ad: tr.menu.pano, simge: 'home' },
  { yol: '/seferler', ad: tr.menu.seferler, simge: 'box' },
  { yol: '/cariler', ad: tr.menu.cariler, simge: 'users' },
  { yol: '/filo', ad: tr.menu.filo, simge: 'truck' },
  { yol: '/suruculer', ad: tr.menu.suruculer, simge: 'id' },
]

const basHarfler = (ad: string) =>
  ad.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toLocaleUpperCase('tr')

export function UstMenu() {
  const firma = useVeri((k) => k.firma(), [])
  const [ilk, ...kalan] = urunAdi.split(' ')
  return (
    <header className="top">
      <div className="logo">
        <i aria-hidden="true">◆</i>
        <div>
          {ilk}
          {kalan.length > 0 && <span> {kalan.join(' ')}</span>}
        </div>
      </div>
      <nav className="menu" aria-label={tr.menu.baslik}>
        {ogeler.map((o) => (
          <NavLink key={o.yol} to={o.yol} end={o.yol === '/'}>
            <Simge ad={o.simge} />
            {o.ad}
          </NavLink>
        ))}
        <span className="pasif" aria-disabled="true">
          <Simge ad="chart" />
          {tr.menu.raporlar} <small>{tr.menu.yakinda}</small>
        </span>
      </nav>
      {firma.durum === 'hazir' && (
        <div className="right">
          <div className="who">
            <b>{firma.veri.ad}</b>
            <small>
              {firma.veri.kullanici} · {firma.veri.rol}
            </small>
          </div>
          <span className="av" aria-hidden="true">{basHarfler(firma.veri.kullanici)}</span>
        </div>
      )}
    </header>
  )
}
