import { tr } from '../../../metin/tr'

const W = 420
const H = 190
const SOL = 34
const ALT = 22
const UST = 12

/** 12 aylık gelir (dolu çizgi) ve gider (kesikli çizgi), milyon TL ölçeğinde. */
export function CizgiGrafik({ veri }: { veri: { ay: number; gelir: number; gider: number }[] }) {
  const enBuyuk = Math.max(...veri.flatMap((v) => [v.gelir, v.gider]), 0)
  if (enBuyuk <= 0) return <p className="bos">{tr.genel.veriYok}</p>
  // Ekseni 4 eşit adıma bölünebilen yuvarlak bir tepe değerine çıkar.
  const adim = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000].find((a) => a * 4 * 1e6 >= enBuyuk) ?? enBuyuk / 4e6
  const tepe = adim * 4 * 1e6
  const x = (i: number) => SOL + (i * (W - SOL - 10)) / (veri.length - 1)
  const y = (v: number) => H - ALT - (v / tepe) * (H - ALT - UST)
  const yol = (sec: (v: (typeof veri)[number]) => number) => veri.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(sec(v)).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr.pano.gelirGider}>
      <defs>
        <linearGradient id="gelirDolgu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--g)" stopOpacity=".38" />
          <stop offset="1" stopColor="var(--g)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <line x1={SOL} x2={W - 10} y1={y((tepe * k) / 4)} y2={y((tepe * k) / 4)} stroke="var(--izgara)" />
          <text x={SOL - 6} y={y((tepe * k) / 4) + 3.500} fill="var(--eksen)" fontSize="9.500" textAnchor="end">
            {(adim * k).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}
          </text>
        </g>
      ))}
      {veri.map((v, i) => (
        <text key={v.ay} x={x(i)} y={H - 6} fill="var(--eksen)" fontSize="9.500" textAnchor="middle">
          {tr.aylar[v.ay - 1]}
        </text>
      ))}
      <path d={`${yol((v) => v.gelir)} L${x(veri.length - 1).toFixed(1)},${H - ALT} L${x(0).toFixed(1)},${H - ALT}Z`} fill="url(#gelirDolgu)" />
      <path d={yol((v) => v.gider)} fill="none" stroke="var(--red)" strokeWidth="2" strokeDasharray="4 4" />
      <path d={yol((v) => v.gelir)} fill="none" stroke="var(--g)" strokeWidth="2.600" />
      {veri.map((v, i) => (
        <circle key={v.ay} cx={x(i)} cy={y(v.gelir)} r="3" fill="var(--bg)" stroke="var(--g2)" strokeWidth="1.800" />
      ))}
    </svg>
  )
}
