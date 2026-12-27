import { useId, useState } from 'react'
import { aracDogrula, bosArac, type AracAlani, type AracHataTuru } from '../../filo/kural'
import type { AracDurumu, AracGirdi, AracKaydi, AracTuru } from '../../filo/tipler'
import { Cekmece, type KartModu } from '../../kabuk/Cekmece'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { Alan, FormHatasi } from '../giris/parcalar'

const turler: AracTuru[] = ['cekici', 'dorse']
const durumlar: AracDurumu[] = ['musait', 'bakimda']
const f = tr.filo.form
const girdi = ({ tur, plaka, marka, model, modelYili, dorseTipi, durum, not }: AracGirdi): AracGirdi => ({ tur, plaka, marka, model, modelYili, dorseTipi, durum, not })

/** Sağdan açılan araç kartı: yeni kayıt, düzenleme ya da yalnızca görüntüleme. */
export function AracKarti({ mod, arac, duzenlenebilir, kapatIstegi, kaydet, duzenle, kapat }: {
  mod: KartModu
  arac?: AracKaydi
  duzenlenebilir: boolean
  kapatIstegi: number
  kaydet(g: AracGirdi): Promise<void>
  duzenle(): void
  kapat(): void
}) {
  const id = useId()
  const [g, setG] = useState<AracGirdi>(() => (arac ? girdi(arac) : bosArac()))
  const [yil, setYil] = useState(() => (arac?.modelYili ? String(arac.modelYili) : ''))
  const [hatalar, setHatalar] = useState<Partial<Record<AracAlani, AracHataTuru>>>({})
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const salt = mod === 'gor'
  const [ilkHal] = useState(() => JSON.stringify([g, yil]))
  const kirli = JSON.stringify([g, yil]) !== ilkHal

  const yaz = <K extends keyof AracGirdi>(alan: K, deger: AracGirdi[K]) => {
    setG((o) => ({ ...o, [alan]: deger }))
    setHatalar({})
    setSunucuHatasi(null)
  }
  const hata = (alan: AracAlani) => (hatalar[alan] ? tr.filo.hata[hatalar[alan]] : undefined)
  const gonder = async () => {
    const y = yil.trim()
    const aday: AracGirdi = { ...g, modelYili: y === '' ? null : /^\d+$/.test(y) ? Number(y) : Number.NaN }
    const h = aracDogrula(aday)
    setHatalar(h)
    if (Object.keys(h).length > 0) return
    setMesgul(true)
    setSunucuHatasi(null)
    try {
      await kaydet(aday)
    } catch (err) {
      setSunucuHatasi(hataMetni(err))
      setMesgul(false)
    }
  }
  const secim = <T extends string>(etiket: string, ek: string, secenekler: T[], secili: T, yazi: Record<T, string>, sec: (t: T) => void) => (
    <div className="girdi">
      <span className="etiket" id={`${id}-${ek}`}>{etiket}</span>
      <div className="seg sigdir" role="group" aria-labelledby={`${id}-${ek}`}>
        {secenekler.map((t) => (
          <button key={t} type="button" aria-pressed={secili === t} disabled={salt && secili !== t} onClick={() => sec(t)}>{yazi[t]}</button>
        ))}
      </div>
    </div>
  )

  return (
    <Cekmece baslik={f[mod]} altBaslik={f.zorunlu} salt={salt} kirli={kirli} mesgul={mesgul} duzenlenebilir={duzenlenebilir}
      kapatIstegi={kapatIstegi} gonder={() => void gonder()} duzenle={duzenle} kapat={kapat}>
      {secim(tr.filo.tur, 'tur', turler, g.tur, tr.aracTuru, (t) => yaz('tur', t))}
      <Alan etiket={f.plaka} value={g.plaka} hata={hata('plaka')} ipucu={salt ? undefined : f.plakaIpucu} readOnly={salt} aria-required autoFocus={!salt}
        autoComplete="off" autoCapitalize="characters" onChange={(e) => yaz('plaka', e.target.value)} />
      <div className="iki">
        <Alan etiket={f.marka} value={g.marka} hata={hata('marka')} readOnly={salt} autoComplete="off" onChange={(e) => yaz('marka', e.target.value)} />
        <Alan etiket={f.model} value={g.model} hata={hata('model')} readOnly={salt} autoComplete="off" onChange={(e) => yaz('model', e.target.value)} />
      </div>
      <div className="iki">
        <Alan etiket={f.modelYili} value={yil} hata={hata('modelYili')} readOnly={salt} inputMode="numeric" autoComplete="off"
          onChange={(e) => { setYil(e.target.value); setHatalar({}) }} />
        {g.tur === 'dorse' && (
          <Alan etiket={f.dorseTipi} value={g.dorseTipi} hata={hata('dorseTipi')} readOnly={salt} placeholder={salt ? undefined : f.dorseTipiOrnek} autoComplete="off"
            onChange={(e) => yaz('dorseTipi', e.target.value)} />
        )}
      </div>
      {secim(f.durum, 'durum', durumlar, g.durum, tr.aracDurumu, (d) => yaz('durum', d))}
      {!salt && <p className="bilgi">{f.durumBilgi}</p>}
      <div className="girdi">
        <label htmlFor={`${id}-not`}>{f.not}</label>
        <textarea id={`${id}-not`} rows={3} value={g.not} readOnly={salt} aria-invalid={hatalar.not ? true : undefined} onChange={(e) => yaz('not', e.target.value)} />
        {hatalar.not && <small className="hata">{tr.filo.hata[hatalar.not]}</small>}
      </div>
      <FormHatasi metin={sunucuHatasi} />
    </Cekmece>
  )
}
