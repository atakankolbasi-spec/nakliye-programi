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
      <b style={{ color: iyi ? 'var(--grn)' : 'var(--red)' }}>
        {fark >= 0 ? '▲' : '▼'} {yuzde(fark)}
      </b>{' '}
      {tr.pano.oncekineGore}
    </>
  )
}

function Kutu({ ad, renk, deger, simge, children }: { ad: string; renk: string; deger: string; simge: SimgeAdi; children?: React.ReactNode }) {
  return (
    <div className="card kpi" data-testid="gosterge">
      <div>
        <div className="l" style={{ color: renk }}>{ad}</div>
        <div className="v" data-testid="gosterge-deger">{deger}</div>
        <div className="d">{children}</div>
      </div>
      <div className="ico" style={{ background: renk, boxShadow: `0 8px 24px color-mix(in srgb, ${renk} 27%, transparent)` }}>
        <Simge ad={simge} />
      </div>
    </div>
  )
}

export function Gostergeler({ ozet, onceki }: { ozet: PanoOzeti; onceki: PanoOzeti }) {
  const tam = (n: number) => paraYaz(Math.round(n), 'TRY')
  return (
    <div className="k4">
      <Kutu ad={tr.pano.gelir} renk="var(--grn)" deger={tam(ozet.gelir)} simge="up">
        <Degisim simdi={ozet.gelir} once={onceki.gelir} artisIyi /> {ozet.seferSayisi > 0 && `· ${ozet.seferSayisi} ${tr.pano.sefer}`}
      </Kutu>
      <Kutu ad={tr.pano.gider} renk="var(--red)" deger={tam(ozet.gider)} simge="down">
        <Degisim simdi={ozet.gider} once={onceki.gider} artisIyi={false} />
      </Kutu>
      <Kutu ad={tr.pano.kar} renk="var(--g)" deger={tam(ozet.kar)} simge="wallet">
        {ozet.karOrani !== null && `${tr.pano.karOrani} ${ozet.karOrani < 0 ? '−' : ''}${yuzde(ozet.karOrani)}`}
      </Kutu>
      <Kutu ad={tr.pano.kmGelir} renk="var(--blu)" deger={ozet.kmBasinaGelir === null ? '—' : paraYaz(Math.round(ozet.kmBasinaGelir * 100) / 100, 'TRY')} simge="truck">
        {ozet.km > 0 && `${ozet.km.toLocaleString('tr-TR')} ${tr.pano.km}`}
      </Kutu>
    </div>
  )
}
