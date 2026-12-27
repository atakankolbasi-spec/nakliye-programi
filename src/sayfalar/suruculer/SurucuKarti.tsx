import { useId, useState } from 'react'
import { bosSurucu, surucuDogrula, type SurucuAlani, type SurucuHataTuru } from '../../filo/kural'
import type { SurucuGirdi, SurucuKaydi } from '../../filo/tipler'
import { Cekmece, type KartModu } from '../../kabuk/Cekmece'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { Alan, FormHatasi } from '../giris/parcalar'

const f = tr.suruculer.form
const girdi = ({ ad, telefon, tcNo, ehliyetNo, not }: SurucuGirdi): SurucuGirdi => ({ ad, telefon, tcNo, ehliyetNo, not })

/** Sağdan açılan sürücü kartı: yeni kayıt, düzenleme ya da yalnızca görüntüleme. */
export function SurucuKarti({ mod, surucu, duzenlenebilir, kimlikGorur, kapatIstegi, kaydet, duzenle, kapat }: {
  mod: KartModu
  surucu?: SurucuKaydi
  duzenlenebilir: boolean
  /** Kimlik ve ehliyet numarası alanları gösterilsin mi. */
  kimlikGorur: boolean
  kapatIstegi: number
  kaydet(g: SurucuGirdi): Promise<void>
  duzenle(): void
  kapat(): void
}) {
  const id = useId()
  const [g, setG] = useState<SurucuGirdi>(() => (surucu ? girdi(surucu) : bosSurucu()))
  const [hatalar, setHatalar] = useState<Partial<Record<SurucuAlani, SurucuHataTuru>>>({})
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const salt = mod === 'gor'
  const [ilkHal] = useState(() => JSON.stringify(g))
  const kirli = JSON.stringify(g) !== ilkHal

  const yaz = (alan: SurucuAlani, deger: string) => {
    setG((o) => ({ ...o, [alan]: deger }))
    setHatalar({})
    setSunucuHatasi(null)
  }
  const hata = (alan: SurucuAlani) => (hatalar[alan] ? tr.suruculer.hata[hatalar[alan]] : undefined)
  const alan = (ad: Exclude<SurucuAlani, 'not'>, etiket: string, ek: { tur?: string; sayisal?: boolean; zorunlu?: boolean } = {}) => (
    <Alan etiket={etiket} value={g[ad]} hata={hata(ad)} readOnly={salt} type={ek.tur ?? 'text'} inputMode={ek.sayisal ? 'numeric' : undefined}
      aria-required={ek.zorunlu || undefined} autoFocus={ad === 'ad' && !salt} autoComplete="off" onChange={(e) => yaz(ad, e.target.value)} />
  )
  const gonder = async () => {
    const h = surucuDogrula(g)
    setHatalar(h)
    if (Object.keys(h).length > 0) return
    setMesgul(true)
    setSunucuHatasi(null)
    try {
      await kaydet(g)
    } catch (err) {
      setSunucuHatasi(hataMetni(err))
      setMesgul(false)
    }
  }

  return (
    <Cekmece baslik={f[mod]} altBaslik={f.zorunlu} salt={salt} kirli={kirli} mesgul={mesgul} duzenlenebilir={duzenlenebilir}
      kapatIstegi={kapatIstegi} gonder={() => void gonder()} duzenle={duzenle} kapat={kapat}>
      {alan('ad', f.ad, { zorunlu: true })}
      {alan('telefon', f.telefon, { tur: 'tel' })}
      <h3 className="bolum">{f.kimlik}</h3>
      {kimlikGorur ? (
        <>
          <div className="iki">
            {alan('tcNo', f.tcNo, { sayisal: true })}
            {alan('ehliyetNo', f.ehliyetNo)}
          </div>
          {!salt && <p className="bilgi">{f.kimlikBilgi}</p>}
        </>
      ) : (
        <p className="bilgi">{f.kimlikGizli}</p>
      )}
      <div className="girdi">
        <label htmlFor={`${id}-not`}>{f.not}</label>
        <textarea id={`${id}-not`} rows={3} value={g.not} readOnly={salt} aria-invalid={hatalar.not ? true : undefined} onChange={(e) => yaz('not', e.target.value)} />
        {hatalar.not && <small className="hata">{tr.suruculer.hata[hatalar.not]}</small>}
      </div>
      <FormHatasi metin={sunucuHatasi} />
    </Cekmece>
  )
}
