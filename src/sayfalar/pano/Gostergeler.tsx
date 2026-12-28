import { paraYaz, type PanoOzeti } from '../../alan/hesap'
import { Simge, type SimgeAdi } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'

const yuzde = (n: number) => `%${Math.abs(n * 100).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`

/** Önceki döneme göre değişim; önceki değer yoksa hiçbir şey göstermez. */
function Degisim({ simdi, once, artisIyi }: { simdi: number; once: number; artisIyi: boolean }) {
  if (!(once > 0)) return null
  const fark = (simdi - once) / once
  const iyi = fark >= 0 === artisIyi
  return (
    <>
      <b className={iyi ? 'iyi' : 'kotu'}>
        {fark >= 0 ? '▲' : '▼'} {yuzde(fark)}
      </b>{' '}
      {tr.pano.oncekineGore}
    </>
  )
}

/** Yılın aylarına göre küçük eğilim çizgisi. Hepsi sıfırsa düz çizgi. */
export function egilimYolu(degerler: number[], en = 120, boy = 40): string {
  const sonlu = degerler.map((d) => (Number.isFinite(d) ? d : 0))
  if (sonlu.length < 2) return ''
  const alt = Math.min(...sonlu)
  const aralik = Math.max(...sonlu) - alt
  return sonlu
    .map((d, i) => {
      const x = (i / (sonlu.length - 1)) * en
      const y = aralik > 0 ? boy - 3 - ((d - alt) / aralik) * (boy - 6) : boy / 2
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

function Kutu({ ad, renk, deger, simge, egilim, altin, children }: { ad: string; renk: string; deger: string; simge: SimgeAdi; egilim?: number[]; altin?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`card kpi yeni${altin ? ' altin' : ''}`} data-testid="gosterge" style={{ color: renk }}>
      <div className="ust">
        <span className="ik"><Simge ad={simge} /></span>
        <span className="l">{ad}</span>
      </div>
      <div className="v" data-testid="gosterge-deger">{deger}</div>
      <div className="d">{children}</div>
      {egilim && (
        <svg className="egilim" data-testid="egilim" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true">
          <path d={egilimYolu(egilim)} />
        </svg>
      )}
    </div>
  )
}

export function Gostergeler({ ozet, onceki, aylik }: { ozet: PanoOzeti; onceki: PanoOzeti; aylik: { gelir: number; gider: number }[] }) {
  const tam = (n: number) => paraYaz(Math.round(n), 'TRY')
  return (
    <div className="k4 pano-k4">
      <Kutu ad={tr.pano.kar} renk="var(--g)" deger={tam(ozet.kar)} simge="wallet" altin egilim={aylik.map((a) => a.gelir - a.gider)}>
        {ozet.karOrani !== null && `${tr.pano.karOrani} ${ozet.karOrani < 0 ? '−' : ''}${yuzde(ozet.karOrani)}`}
      </Kutu>
      <Kutu ad={tr.pano.gelir} renk="var(--grn)" deger={tam(ozet.gelir)} simge="up" egilim={aylik.map((a) => a.gelir)}>
        <Degisim simdi={ozet.gelir} once={onceki.gelir} artisIyi /> {ozet.seferSayisi > 0 && `· ${ozet.seferSayisi} ${tr.pano.sefer}`}
      </Kutu>
      <Kutu ad={tr.pano.gider} renk="var(--red)" deger={tam(ozet.gider)} simge="down" egilim={aylik.map((a) => a.gider)}>
        <Degisim simdi={ozet.gider} once={onceki.gider} artisIyi={false} />
      </Kutu>
      <Kutu ad={tr.pano.kmGelir} renk="var(--blu)" deger={ozet.kmBasinaGelir === null ? '—' : paraYaz(Math.round(ozet.kmBasinaGelir * 100) / 100, 'TRY')} simge="truck">
        {ozet.km > 0 && `${ozet.km.toLocaleString('tr-TR')} ${tr.pano.km}`}
      </Kutu>
    </div>
  )
}
