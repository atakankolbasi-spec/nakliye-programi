import { tr } from '../../../metin/tr'

const R = 52
const CEVRE = 2 * Math.PI * R

export interface Dilim {
  ad: string
  yuzde: number
  renk: string
}

export function HalkaGrafik({ dilimler, orta, altYazi }: { dilimler: Dilim[]; orta: string; altYazi: string }) {
  if (dilimler.length === 0) return <p className="bos">{tr.genel.veriYok}</p>
  let onceki = 0
  return (
    <>
      <svg viewBox="0 0 150 150" style={{ width: 150, height: 150, margin: '0 auto', flex: 'none' }} role="img" aria-label={tr.pano.giderDagilimi}>
        {dilimler.map((d) => {
          const uzunluk = Math.max(0, (d.yuzde / 100) * CEVRE - (dilimler.length > 1 ? 4 : 0))
          const kaydirma = -(onceki / 100) * CEVRE
          onceki += d.yuzde
          return (
            <circle key={d.ad} cx="75" cy="75" r={R} fill="none" stroke={d.renk} strokeWidth="15" strokeLinecap="round"
              strokeDasharray={`${uzunluk.toFixed(1)} ${CEVRE.toFixed(1)}`} strokeDashoffset={kaydirma.toFixed(1)} transform="rotate(-90 75 75)" />
          )
        })}
        <text x="75" y="72" fill="var(--yazi)" fontSize="17" fontWeight="700" textAnchor="middle">{orta}</text>
        <text x="75" y="88" fill="var(--mut)" fontSize="9.500" textAnchor="middle">{altYazi}</text>
      </svg>
      <div className="leg">
        {dilimler.map((d) => (
          <span key={d.ad}>
            <i style={{ background: d.renk }} />
            {d.ad} %{Math.round(d.yuzde)}
          </span>
        ))}
      </div>
    </>
  )
}
