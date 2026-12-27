import { useEffect, useId, useState, type FormEvent } from 'react'
import { ADRES_SINIRI, bosAdres, bosCari, cariDogrula, type CariAlani, type CariHataTuru } from '../../cari/kural'
import type { CariAdresi, CariGirdi, CariKaydi, CariTuru } from '../../cari/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { Alan, FormHatasi } from '../giris/parcalar'

export type KartModu = 'yeni' | 'duzenle' | 'gor'
const turler: CariTuru[] = ['musteri', 'tedarikci', 'ikisi']
const f = tr.cariler.form

/** Sağdan açılan cari kartı: yeni kayıt, düzenleme ya da yalnızca görüntüleme. */
export function CariKarti({ mod, cari, duzenlenebilir, kaydet, duzenle, kapat }: {
  mod: KartModu
  cari?: CariKaydi
  /** Görüntüleme modunda "Düzenle" düğmesi gösterilsin mi. */
  duzenlenebilir: boolean
  kaydet(g: CariGirdi): Promise<void>
  duzenle(): void
  kapat(): void
}) {
  const baslikId = useId()
  const [g, setG] = useState<CariGirdi>(() => (cari ? { ...bosCari(), ...cari, adresler: cari.adresler.map((a) => ({ ...a })) } : bosCari()))
  const [vade, setVade] = useState(() => (cari ? String(cari.vadeGun) : ''))
  const [hatalar, setHatalar] = useState<Partial<Record<CariAlani, CariHataTuru>>>({})
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const salt = mod === 'gor'

  useEffect(() => {
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && kapat()
    document.addEventListener('keydown', tus)
    return () => document.removeEventListener('keydown', tus)
  }, [kapat])

  const yaz = <K extends keyof CariGirdi>(alan: K, deger: CariGirdi[K]) => {
    setG((o) => ({ ...o, [alan]: deger }))
    setHatalar({})
  }
  const adresYaz = (i: number, alan: keyof CariAdresi, deger: string) =>
    yaz('adresler', g.adresler.map((a, j) => (j === i ? { ...a, [alan]: deger } : a)))
  const hata = (alan: CariAlani) => (hatalar[alan] ? tr.cariler.hata[hatalar[alan]] : undefined)
  const metinAlani = (alan: 'unvan' | 'kisaAd' | 'vergiDairesi' | 'vergiNo' | 'yetkili' | 'telefon' | 'eposta' | 'sehir', etiket: string, ek: { ipucu?: string; zorunlu?: boolean; tur?: string } = {}) => (
    <Alan etiket={etiket} value={g[alan]} hata={hata(alan)} ipucu={ek.ipucu} readOnly={salt} type={ek.tur ?? 'text'} aria-required={ek.zorunlu || undefined}
      autoFocus={alan === 'unvan' && !salt} autoComplete="off" onChange={(e) => yaz(alan, e.target.value)} />
  )

  const gonder = async (e: FormEvent) => {
    e.preventDefault()
    if (salt || mesgul) return
    const girdi: CariGirdi = { ...g, vadeGun: vade.trim() === '' ? 0 : Number(vade.trim().replace(',', '.')) }
    const h = cariDogrula(girdi)
    setHatalar(h)
    if (Object.keys(h).length > 0) return
    setMesgul(true)
    setSunucuHatasi(null)
    try {
      await kaydet(girdi)
    } catch (err) {
      setSunucuHatasi(hataMetni(err))
      setMesgul(false)
    }
  }

  return (
    <>
      <div className="perde" onClick={kapat} />
      <form className="cekmece" role="dialog" aria-modal="true" aria-labelledby={baslikId} noValidate onSubmit={(e) => void gonder(e)}>
        <header>
          <div>
            <h2 id={baslikId}>{f[mod]}</h2>
            {!salt && <small>{f.zorunlu}</small>}
          </div>
          <button type="button" className="btn kare" aria-label={f.kapat} onClick={kapat}><Simge ad="x" /></button>
        </header>
        <div className="govde">
          <div className="girdi">
            <span className="etiket" id={`${baslikId}-tur`}>{tr.cariler.tur}</span>
            <div className="seg sigdir" role="group" aria-labelledby={`${baslikId}-tur`}>
              {turler.map((t) => (
                <button key={t} type="button" aria-pressed={g.tur === t} disabled={salt && g.tur !== t} onClick={() => yaz('tur', t)}>{tr.cariTuru[t]}</button>
              ))}
            </div>
          </div>
          {metinAlani('unvan', f.unvan, { zorunlu: true })}
          <div className="iki">
            {metinAlani('kisaAd', f.kisaAd, { ipucu: f.kisaAdIpucu })}
            <Alan etiket={f.vade} value={vade} hata={hata('vadeGun')} readOnly={salt} inputMode="numeric" autoComplete="off"
              onChange={(e) => { setVade(e.target.value); setHatalar({}) }} />
          </div>
          <div className="iki">
            {metinAlani('vergiDairesi', f.vergiDairesi)}
            {metinAlani('vergiNo', f.vergiNo)}
          </div>
          <h3 className="bolum">{f.iletisim}</h3>
          <div className="iki">
            {metinAlani('yetkili', f.yetkili)}
            {metinAlani('telefon', f.telefon, { tur: 'tel' })}
          </div>
          <div className="iki">
            {metinAlani('eposta', f.eposta, { tur: 'email' })}
            {metinAlani('sehir', f.sehir)}
          </div>
          <h3 className="bolum">{f.adresler}</h3>
          {!salt && <p className="soluk kucuk">{f.adreslerAciklama}</p>}
          {g.adresler.length === 0 && salt && <p className="soluk">{f.adresYok}</p>}
          {g.adresler.map((a, i) => (
            <div className="adres" key={i}>
              <input aria-label={f.adresAdi(i + 1)} placeholder={f.adresAdiOrnek} value={a.baslik} readOnly={salt} onChange={(e) => adresYaz(i, 'baslik', e.target.value)} />
              <input aria-label={f.adresSehri(i + 1)} placeholder={f.adresSehriOrnek} value={a.sehir} readOnly={salt} onChange={(e) => adresYaz(i, 'sehir', e.target.value)} />
              {!salt && (
                <button type="button" className="btn kare kirmizi" aria-label={f.adresSil(i + 1)} onClick={() => yaz('adresler', g.adresler.filter((_, j) => j !== i))}><Simge ad="trash" /></button>
              )}
              <input className="tam" aria-label={f.adresAcik(i + 1)} placeholder={f.adresAcikOrnek} value={a.adres} readOnly={salt} onChange={(e) => adresYaz(i, 'adres', e.target.value)} />
            </div>
          ))}
          {hatalar.adresler && <small className="hata" role="alert">{tr.cariler.hata[hatalar.adresler]}</small>}
          {!salt && (
            <button type="button" className="btn kendi" disabled={g.adresler.length >= ADRES_SINIRI} onClick={() => yaz('adresler', [...g.adresler, bosAdres()])}>
              <Simge ad="plus" />{f.adresEkle}
            </button>
          )}
          <div className="girdi">
            <label htmlFor={`${baslikId}-not`}>{f.not}</label>
            <textarea id={`${baslikId}-not`} rows={3} value={g.not} readOnly={salt} aria-invalid={hatalar.not ? true : undefined} onChange={(e) => yaz('not', e.target.value)} />
            {hatalar.not && <small className="hata">{tr.cariler.hata[hatalar.not]}</small>}
          </div>
          <FormHatasi metin={sunucuHatasi} />
        </div>
        <footer>
          {salt ? (
            <>
              <button type="button" className="btn" onClick={kapat}>{f.kapat}</button>
              {duzenlenebilir && <button type="button" className="btn gold" onClick={duzenle}>{f.duzenleDugme}</button>}
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={kapat}>{tr.genel.vazgec}</button>
              <button type="submit" className="btn gold" disabled={mesgul}>{f.kaydet}</button>
            </>
          )}
        </footer>
      </form>
    </>
  )
}
