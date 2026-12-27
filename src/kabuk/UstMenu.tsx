import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { tr, urunAdi } from '../metin/tr'
import { useOturum } from '../oturum/OturumBaglami'
import { denemeDurumu, yerelBugun } from '../oturum/yetki'
import { useVeri } from '../veri/KaynakBaglami'
import { useKok } from './Kabuk'
import { Simge, type SimgeAdi } from './Simge'

const ogeler: { yol: string; ad: string; simge: SimgeAdi }[] = [
  { yol: '', ad: tr.menu.pano, simge: 'home' },
  { yol: '/seferler', ad: tr.menu.seferler, simge: 'box' },
  { yol: '/cariler', ad: tr.menu.cariler, simge: 'users' },
  { yol: '/filo', ad: tr.menu.filo, simge: 'truck' },
  { yol: '/suruculer', ad: tr.menu.suruculer, simge: 'id' },
]

const basHarfler = (ad: string) =>
  ad.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toLocaleUpperCase('tr')

export function Logo() {
  const [ilk, ...kalan] = urunAdi.split(' ')
  return (
    <div className="logo">
      <i aria-hidden="true">◆</i>
      <div>
        {ilk}
        {kalan.length > 0 && <span> {kalan.join(' ')}</span>}
      </div>
    </div>
  )
}

function DenemeRozeti() {
  const { oturum } = useOturum()
  if (!oturum?.firma) return null
  const d = denemeDurumu(oturum.firma, yerelBugun())
  if (oturum.firma.durum === 'durduruldu') return <span className="rozet kirmizi">{tr.hesap.durduruldu}</span>
  if (!d.deneme) return null
  if (d.saltOkunur) return <span className="rozet kirmizi">{tr.hesap.denemeBitti}</span>
  return <span className="rozet">{tr.hesap.deneme(d.kalanGun)}</span>
}

function HesapMenusu({ ad }: { ad: string }) {
  const { kaynak, ayarla } = useOturum()
  const git = useNavigate()
  const [acik, setAcik] = useState(false)
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!acik) return
    const disari = (e: MouseEvent) => !kutu.current?.contains(e.target as Node) && setAcik(false)
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && setAcik(false)
    document.addEventListener('mousedown', disari)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('mousedown', disari)
      document.removeEventListener('keydown', tus)
    }
  }, [acik])
  const cik = async () => {
    await kaynak.cikis().catch(() => undefined)
    ayarla(null)
    git('/giris', { replace: true })
  }
  return (
    <div className="hesap" ref={kutu}>
      <button className="av" aria-label={tr.hesap.menu} aria-haspopup="menu" aria-expanded={acik} onClick={() => setAcik(!acik)}>
        {basHarfler(ad)}
      </button>
      {acik && (
        <div className="card hesap-menu" role="menu">
          <Link role="menuitem" to="/ayarlar/kullanicilar" onClick={() => setAcik(false)}>
            {tr.hesap.kullanicilar}
          </Link>
          <button role="menuitem" onClick={cik}>
            {tr.hesap.cikis}
          </button>
        </div>
      )}
    </div>
  )
}

export function UstMenu({ demo = false }: { demo?: boolean }) {
  const kok = useKok()
  const firma = useVeri((k) => k.firma(), [])
  return (
    <header className="top">
      <Logo />
      <nav className="menu" aria-label={tr.menu.baslik}>
        {ogeler.map((o) => (
          <NavLink key={o.yol} to={kok + o.yol || '/'} end={o.yol === ''}>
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
          {!demo && <DenemeRozeti />}
          <div className="who">
            <b>{firma.veri.ad}</b>
            <small>
              {firma.veri.kullanici} · {firma.veri.rol}
            </small>
          </div>
          {demo ? (
            <span className="av" aria-hidden="true">{basHarfler(firma.veri.kullanici)}</span>
          ) : (
            <HesapMenusu ad={firma.veri.kullanici} />
          )}
        </div>
      )}
    </header>
  )
}
