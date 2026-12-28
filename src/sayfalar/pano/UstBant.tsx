import tir from '../../gorsel/ust-tir.jpg'
import { tr } from '../../metin/tr'
import type { DonemTuru } from './donem'

const donemler: DonemTuru[] = ['bugun', 'hafta', 'ay', 'yil']

/** Seçili dönemin kısa adı: 'Aralık 2026', '2026', 'Bu hafta', 'Bugün'. */
export function donemAdi(tur: DonemTuru, bugun: string): string {
  const yil = bugun.slice(0, 4)
  if (tur === 'ay') return `${tr.aylarUzun[Number(bugun.slice(5, 7)) - 1] ?? ''} ${yil}`.trim()
  if (tur === 'yil') return yil
  return tur === 'hafta' ? tr.pano.buHafta : tr.donem.bugun
}

interface Ozet {
  /** Kullanıcının adı soyadı; yalnız ilk adı yazılır. */
  kullanici: string
  sefer: number
  yolda: number
}

/** Panonun üstündeki geniş bant: karşılama, dönem özeti, dönem düğmeleri ve tır görseli. */
export function UstBant({ donemTuru, sec, bugun, ozet }: { donemTuru: DonemTuru; sec: (d: DonemTuru) => void; bugun: string; ozet?: Ozet }) {
  return (
    <section className="hero" data-testid="ust-bant">
      <div className="ic">
        <div className="et">{tr.pano.merkez}</div>
        {ozet && <p className="selam">{tr.pano.selam(new Date().getHours(), ozet.kullanici.trim().split(/\s+/)[0] ?? '')}</p>}
        {ozet && (
          <p className="oz" data-testid="ust-ozet">
            {tr.pano.ozet(donemAdi(donemTuru, bugun), ozet.sefer)}
            <b>{tr.pano.yolda(ozet.yolda)}</b>
          </p>
        )}
        <div className="seg" role="group" aria-label={tr.donem.etiket}>
          {donemler.map((d) => (
            <button key={d} aria-pressed={d === donemTuru} onClick={() => sec(d)}>{tr.donem[d]}</button>
          ))}
        </div>
      </div>
      <img src={tir} alt="" />
    </section>
  )
}
