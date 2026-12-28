import { useEffect, useState } from 'react'
import type { Sefer } from '../../alan/tipler'
import { seferRotasi, type Rota } from '../../harita/konum'
import { HARITA, TURKIYE, ULKELER } from '../../harita/ulkeler'
import { tr } from '../../metin/tr'
import { tarihYaz } from '../seferler/SeferSatiri'
import { guzergah } from './grafikVerisi'

/** Telefonda harita Türkiye'ye yaklaşır; geniş ekranda Avrupa'dan Kafkasya'ya kadar görünür. */
const TAM = `0 0 ${HARITA.en} ${HARITA.boy}`
const YAKIN = '480 190 392 400'

function useDar(): boolean {
  const [dar, setDar] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width:700px)').matches)
  useEffect(() => {
    const m = matchMedia('(max-width:700px)')
    const dinle = () => setDar(m.matches)
    m.addEventListener('change', dinle)
    return () => m.removeEventListener('change', dinle)
  }, [])
  return dar
}

export interface HaritaSeferi { sefer: Sefer; rota: Rota | null; arac: string; surucu: string }

export function haritaSeferleri(acik: Sefer[], bugun: string, arac: (s: Sefer) => { arac: string; surucu: string }): HaritaSeferi[] {
  return acik.map((sefer) => ({ sefer, rota: seferRotasi(sefer, bugun), ...arac(sefer) }))
}

export function SeferHaritasi({ seferler, seciliId, musait }: { seferler: HaritaSeferi[]; seciliId?: string; musait: number }) {
  const dar = useDar()
  const secili = seferler.find((x) => x.sefer.id === seciliId)
  const say = (d: Sefer['durum']) => seferler.filter((x) => x.sefer.durum === d).length
  const sayilar = [
    { ad: `${say('yolda')} ${tr.durum.yolda.toLocaleLowerCase('tr')}`, renk: 'var(--blu)' },
    { ad: `${say('yuklendi')} ${tr.durum.yuklendi.toLocaleLowerCase('tr')}`, renk: 'var(--g)' },
    { ad: `${say('planlandi')} ${tr.durum.planlandi.toLocaleLowerCase('tr')}`, renk: 'var(--mut)' },
    { ad: `${musait} ${tr.pano.musaitArac}`, renk: 'var(--grn)' },
  ]
  const sonTeslim = secili?.sefer.yukler.map((y) => y.teslimTarihi).sort().at(-1) ?? ''
  return (
    <section className="card harita-kart" data-testid="harita-kart">
      <header>
        <h3>{tr.pano.harita}</h3>
        <small>{tr.pano.haritaNotu}</small>
      </header>
      <div className="harita-alan">
        <svg viewBox={dar ? YAKIN : TAM} preserveAspectRatio="xMidYMid slice" role="img" aria-label={tr.pano.haritaAdi}>
          <defs>
            <linearGradient id="rota-altin" x1="0" x2="1">
              <stop offset="0" stopColor="#b8862f" />
              <stop offset="1" stopColor="#f6dca0" />
            </linearGradient>
          </defs>
          <path d={ULKELER} className="ulke" />
          <path d={TURKIYE} className="turkiye" />
          {seferler.map(({ sefer, rota }) => rota && (
            <g key={sefer.id} className={sefer.id === seciliId ? 'rota secili' : 'rota'} data-testid="rota">
              <path d={rota.tamYol} className="tam" />
              {rota.oran > 0 && <path d={rota.gidilenYol} className="gidilen" />}
              <circle cx={rota.bas.x} cy={rota.bas.y} r="3.4" className="uc" />
              <circle cx={rota.bit.x} cy={rota.bit.y} r="3.4" className="uc" />
              {sefer.durum === 'yolda' && (
                <g data-testid="arac-noktasi">
                  <circle cx={rota.arac.x} cy={rota.arac.y} r={sefer.id === seciliId ? 15 : 11} className="hale" />
                  <circle cx={rota.arac.x} cy={rota.arac.y} r={sefer.id === seciliId ? 6.5 : 5} className="arac" />
                </g>
              )}
            </g>
          ))}
          {secili?.rota && secili.sefer.yukler.length > 0 && (
            <>
              <text x={secili.rota.bas.x} y={secili.rota.bas.y - 9} className="yer">{secili.sefer.yukler[0].yuklemeYeri}</text>
              <text x={secili.rota.bit.x} y={secili.rota.bit.y - 9} className="yer">{secili.sefer.yukler[secili.sefer.yukler.length - 1].teslimYeri}</text>
            </>
          )}
        </svg>
        {seferler.length === 0 && <p className="harita-bos">{tr.pano.haritaBos}</p>}
        {secili && (
          <div className="secili-sefer" data-testid="secili-sefer">
            <div className="ust">
              <b className="no">{secili.sefer.no}</b>
              <span className={`tg ${secili.sefer.tur}`}>{tr.tur[secili.sefer.tur]}</span>
              <span className="durum">{tr.durum[secili.sefer.durum]}</span>
            </div>
            <div className="guz">{guzergah(secili.sefer)}</div>
            <div className="alt">{[secili.arac, secili.surucu].filter(Boolean).join(' · ')}</div>
            <div className="alt">{tr.seferler.teslim} {tarihYaz(sonTeslim)}</div>
            {!secili.rota && <div className="alt uyari">{tr.pano.yerBilinmiyor}</div>}
          </div>
        )}
        <ul className="harita-sayilar">
          {sayilar.map((x) => (
            <li key={x.ad} data-testid="harita-sayi"><i style={{ background: x.renk }} />{x.ad}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
