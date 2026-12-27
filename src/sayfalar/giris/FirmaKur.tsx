import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import { adGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, GirisKabugu, Gonder, useIslem } from './parcalar'

/** Giriş yapmış ama firması olmayan kullanıcı (ör. firmadan çıkarılmış) buradan firma kurar. */
export function FirmaKur() {
  const { oturum, yukleniyor, kaynak, ayarla } = useOturum()
  const git = useNavigate()
  const [firmaAdi, setFirmaAdi] = useState('')
  const [adSoyad, setAdSoyad] = useState(oturum?.kullanici.adSoyad ?? '')
  const [eksik, setEksik] = useState<{ firmaAdi?: string; adSoyad?: string }>({})
  const { mesgul, hata, calistir } = useIslem()

  if (yukleniyor) return null
  if (!oturum) return <Navigate to="/giris" replace />
  if (oturum.firma) return <Navigate to="/" replace />

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    const yeni = {
      firmaAdi: adGecerli(firmaAdi) ? undefined : tr.giris.eksik.firmaAdi,
      adSoyad: adGecerli(adSoyad) ? undefined : tr.giris.eksik.adSoyad,
    }
    setEksik(yeni)
    if (yeni.firmaAdi || yeni.adSoyad) return
    void calistir(async () => ayarla(await kaynak.firmaKur(firmaAdi, adSoyad)))
  }
  const cik = async () => {
    await kaynak.cikis().catch(() => undefined)
    ayarla(null)
    git('/giris', { replace: true })
  }

  return (
    <GirisKabugu>
      <h1>{tr.giris.firmaKurBaslik}</h1>
      <p className="alt">{tr.giris.firmaKurAlt}</p>
      <form className="form" onSubmit={gonder} onChange={() => setEksik({})} noValidate>
        <FormHatasi metin={hata} />
        <Alan etiket={tr.giris.alan.firmaAdi} autoComplete="organization" value={firmaAdi} onChange={(e) => setFirmaAdi(e.target.value)} hata={eksik.firmaAdi} />
        <Alan etiket={tr.giris.alan.adSoyad} autoComplete="name" value={adSoyad} onChange={(e) => setAdSoyad(e.target.value)} hata={eksik.adSoyad} />
        <Gonder mesgul={mesgul}>{tr.giris.firmayiKur}</Gonder>
      </form>
      <div className="gk-alt">
        <span>{oturum.kullanici.eposta}</span>
        <button className="baglanti" onClick={cik}>{tr.hesap.cikis}</button>
      </div>
    </GirisKabugu>
  )
}
