import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import { epostaGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, Gonder, useIslem } from './parcalar'

export function Giris() {
  const { kaynak, ayarla } = useOturum()
  const konum = useLocation()
  // Davet linkinden gelen kişi "hesap aç" derse yeni firma kurmaya değil davete dönsün.
  const donus = (konum.state as { donus?: string } | null)?.donus
  const davetYolu = donus?.startsWith('/davet/') ? donus : undefined
  const [eposta, setEposta] = useState('')
  const [sifre, setSifre] = useState('')
  const [eksik, setEksik] = useState<{ eposta?: string; sifre?: string }>({})
  const { mesgul, hata, calistir } = useIslem()

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    const yeni = {
      eposta: epostaGecerli(eposta) ? undefined : tr.giris.eksik.eposta,
      sifre: sifre ? undefined : tr.giris.eksik.sifreBos,
    }
    setEksik(yeni)
    if (yeni.eposta || yeni.sifre) return
    // Oturum ayarlanınca çerçeve, istenen sayfaya yönlendirir.
    void calistir(async () => ayarla(await kaynak.giris(eposta, sifre)))
  }

  return (
    <>
      <h1>{tr.giris.girisBaslik}</h1>
      <p className="alt">{tr.giris.girisAlt}</p>
      <form className="form" onSubmit={gonder} onChange={() => setEksik({})} noValidate>
        <FormHatasi metin={hata} />
        <Alan etiket={tr.giris.alan.eposta} type="email" autoComplete="email" value={eposta} onChange={(e) => setEposta(e.target.value)} hata={eksik.eposta} />
        <Alan etiket={tr.giris.alan.sifre} type="password" autoComplete="current-password" value={sifre} onChange={(e) => setSifre(e.target.value)} hata={eksik.sifre} />
        <Gonder mesgul={mesgul}>{tr.giris.girisYap}</Gonder>
      </form>
      <div className="gk-alt">
        <span>
          {tr.giris.hesabinYokMu}{' '}
          <Link className="baglanti" to={davetYolu ?? '/kayit'} state={konum.state}>{tr.giris.hesapAcin}</Link>
        </span>
        <Link className="baglanti" to="/sifremi-unuttum">{tr.giris.sifremiUnuttum}</Link>
      </div>
    </>
  )
}
