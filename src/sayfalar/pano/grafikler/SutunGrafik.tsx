import { tr } from '../../../metin/tr'

const W = 280
const H = 190
const TABAN = 162
const BOY = 136

const kisalt = (ad: string) =>
  ad.split(' → ').map((p) => p.slice(0, 3).toLocaleUpperCase('tr')).join('→')

export function SutunGrafik({ veri }: { veri: { ad: string; adet: number }[] }) {
  if (veri.length === 0) return <p className="bos">{tr.genel.veriYok}</p>
  const enBuyuk = Math.max(...veri.map((v) => v.adet))
  const tepe = Math.max(4, Math.ceil(enBuyuk / 4) * 4)
  const aralik = (W - 30) / veri.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr.pano.guzergahlar}>
      <defs>
        <linearGradient id="sutunDolgu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--blu)" />
          <stop offset="1" stopColor="var(--blu2)" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <line x1="22" x2={W - 5} y1={TABAN - (k * BOY) / 4} y2={TABAN - (k * BOY) / 4} stroke="var(--izgara)" />
          <text x="16" y={TABAN + 3 - (k * BOY) / 4} fill="var(--eksen)" fontSize="9.500" textAnchor="end">
            {(tepe * k) / 4}
          </text>
        </g>
      ))}
      {veri.map((v, i) => {
        const h = (v.adet / tepe) * BOY
        const orta = 26 + aralik * (i + 0.5)
        return (
          <g key={v.ad}>
            <title>{`${v.ad}: ${v.adet}`}</title>
            <rect x={orta - 12} y={TABAN - h} width="24" height={h} rx="6" fill="url(#sutunDolgu)" />
            <text x={orta} y={TABAN - h - 6} fill="var(--etiket)" fontSize="10" fontWeight="700" textAnchor="middle">{v.adet}</text>
            <text x={orta} y={H - 10} fill="var(--mut)" fontSize="8.500" textAnchor="middle">{kisalt(v.ad)}</text>
          </g>
        )
      })}
    </svg>
  )
}
