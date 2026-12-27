import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import { sifreGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, GirisKabugu, Gonder, useIslem } from './parcalar'

/** E-postadaki şifre yenileme bağlantısı buraya gelir; bağlantı kısa süreli oturum açar. */
export function SifreYenile() {
  const { oturum, yukleniyor, kaynak } = useOturum()
  const git = useNavigate()
  const [sifre, setSifre] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [eksik, setEksik] = useState<{ sifre?: string; tekrar?: string }>({})
  const { mesgul, hata, calistir } = useIslem()

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    const yeni = {
      sifre: sifreGecerli(sifre) ? undefined : tr.giris.eksik.sifreKisa,
      tekrar: sifre === tekrar ? undefined : tr.giris.eksik.sifreFarkli,
    }
    setEksik(yeni)
    if (yeni.sifre || yeni.tekrar) return
    void calistir(async () => {
      await kaynak.sifreDegistir(sifre)
      git('/', { replace: true })
    })
  }

  if (yukleniyor) return null
  return (
    <GirisKabugu>
      <h1>{tr.giris.yenileBaslik}</h1>
      {oturum ? (
        <form className="form ust-bosluk" onSubmit={gonder} onChange={() => setEksik({})} noValidate>
          <FormHatasi metin={hata} />
          <Alan etiket={tr.giris.alan.yeniSifre} type="password" autoComplete="new-password" value={sifre} onChange={(e) => setSifre(e.target.value)} hata={eksik.sifre} ipucu={tr.giris.alan.sifreIpucu} />
          <Alan etiket={tr.giris.alan.yeniSifreTekrar} type="password" autoComplete="new-password" value={tekrar} onChange={(e) => setTekrar(e.target.value)} hata={eksik.tekrar} />
          <Gonder mesgul={mesgul}>{tr.giris.sifreyiDegistir}</Gonder>
        </form>
      ) : (
        <>
          <p className="alt">{tr.giris.yenileGecersiz}</p>
          <Link className="baglanti" to="/sifremi-unuttum">{tr.giris.yeniBaglantiIste}</Link>
        </>
      )}
    </GirisKabugu>
  )
}
