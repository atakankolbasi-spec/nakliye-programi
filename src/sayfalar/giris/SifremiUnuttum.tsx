import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import { epostaGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, Gonder, useIslem } from './parcalar'

export function SifremiUnuttum() {
  const { kaynak } = useOturum()
  const [eposta, setEposta] = useState('')
  const [eksik, setEksik] = useState<string>()
  const [gonderildi, setGonderildi] = useState(false)
  const { mesgul, hata, calistir } = useIslem()

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    if (!epostaGecerli(eposta)) return setEksik(tr.giris.eksik.eposta)
    setEksik(undefined)
    void calistir(async () => {
      await kaynak.sifreSifirlamaIste(eposta)
      setGonderildi(true)
    })
  }

  return (
    <>
      <h1>{tr.giris.unuttumBaslik}</h1>
      {gonderildi ? (
        <p className="form-bilgi" role="status">{tr.giris.unuttumGonderildi}</p>
      ) : (
        <>
          <p className="alt">{tr.giris.unuttumAlt}</p>
          <form className="form" onSubmit={gonder} onChange={() => setEksik(undefined)} noValidate>
            <FormHatasi metin={hata} />
            <Alan etiket={tr.giris.alan.eposta} type="email" autoComplete="email" value={eposta} onChange={(e) => setEposta(e.target.value)} hata={eksik} />
            <Gonder mesgul={mesgul}>{tr.giris.baglantiGonder}</Gonder>
          </form>
        </>
      )}
      <div className="gk-alt">
        <Link className="baglanti" to="/giris">{tr.giris.giriseDon}</Link>
      </div>
    </>
  )
}
