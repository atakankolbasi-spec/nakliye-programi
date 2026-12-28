import { tr } from '../../metin/tr'
import { Simge } from '../../kabuk/Simge'
import { durumBilgisi } from '../seferler/durum'
import { tarihYaz } from '../seferler/SeferSatiri'
import { guzergah } from './grafikVerisi'
import type { HaritaSeferi } from './SeferHaritasi'
import { ilerleme } from '../../harita/konum'

/** Yolda ve hazırlanan seferler; satıra basınca haritada o sefer seçilir. */
export function SeferAkisi({ seferler, seciliId, sec, bugun }: { seferler: HaritaSeferi[]; seciliId?: string; sec: (id: string) => void; bugun: string }) {
  return (
    <section className="card akis" data-testid="sefer-akisi">
      <header>
        <h3>{tr.pano.akis}</h3>
        <small>{tr.pano.akisAlt}</small>
      </header>
      {seferler.length === 0 ? (
        <p className="bos">{tr.pano.akisBos}</p>
      ) : (
        <ul>
          {seferler.map(({ sefer: s, arac }) => {
            const durum = durumBilgisi(s.durum)
            const yuzde = Math.round(ilerleme(s, bugun) * 100)
            const teslim = s.yukler.map((y) => y.teslimTarihi).sort().at(-1) ?? ''
            return (
              <li key={s.id}>
                <button aria-pressed={s.id === seciliId} onClick={() => sec(s.id)} style={{ color: durum.renk }}>
                  <span className="ik"><Simge ad={s.durum === 'yolda' ? 'truck' : 'box'} /></span>
                  <span className="ak-orta">
                    <span className="ust"><b className="no">{s.no}</b><span className={`tg ${s.tur}`}>{tr.tur[s.tur]}</span></span>
                    <span className="guz">{guzergah(s)}</span>
                    <span className="alt">{[arac, `${tr.seferler.teslim} ${tarihYaz(teslim)}`].filter(Boolean).join(' · ')}</span>
                    <span className="cubuk" role="progressbar" aria-label={tr.pano.ilerleme} aria-valuemin={0} aria-valuemax={100} aria-valuenow={yuzde}>
                      <i style={{ width: `${yuzde}%` }} />
                    </span>
                  </span>
                  <span className="dr2">{durum.ad}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
