import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import { OturumHatasi } from '../../oturum/tipler'
import { adGecerli, epostaGecerli, sifreGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, Gonder, useIslem } from './parcalar'

export function Kayit() {
  const { kaynak, ayarla } = useOturum()
  const konum = useLocation()
  const [f, setF] = useState({ adSoyad: '', firmaAdi: '', eposta: '', sifre: '' })
  const [eksik, setEksik] = useState<Partial<Record<keyof typeof f, string>>>({})
  const [onayBekliyor, setOnayBekliyor] = useState(false)
  const { mesgul, hata, calistir } = useIslem()
  const yaz = (alan: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [alan]: e.target.value })

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    const yeni = {
      adSoyad: adGecerli(f.adSoyad) ? undefined : tr.giris.eksik.adSoyad,
      firmaAdi: adGecerli(f.firmaAdi) ? undefined : tr.giris.eksik.firmaAdi,
      eposta: epostaGecerli(f.eposta) ? undefined : tr.giris.eksik.eposta,
      sifre: sifreGecerli(f.sifre) ? undefined : tr.giris.eksik.sifreKisa,
    }
    setEksik(yeni)
    if (Object.values(yeni).some(Boolean)) return
    void calistir(async () => {
      try {
        ayarla(await kaynak.kayit(f))
      } catch (h) {
        if (h instanceof OturumHatasi && h.kod === 'eposta_onayi') setOnayBekliyor(true)
        else throw h
      }
    })
  }

  if (onayBekliyor) {
    return (
      <>
        <h1>{tr.giris.kayitBaslik}</h1>
        <p className="form-bilgi" role="status">{tr.giris.epostaOnayi}</p>
        <div className="gk-alt">
          <Link className="baglanti" to="/giris">{tr.giris.giriseDon}</Link>
        </div>
      </>
    )
  }
  return (
    <>
      <h1>{tr.giris.kayitBaslik}</h1>
      <p className="alt">{tr.giris.kayitAlt}</p>
      <form className="form" onSubmit={gonder} onChange={() => setEksik({})} noValidate>
        <FormHatasi metin={hata} />
        <Alan etiket={tr.giris.alan.adSoyad} autoComplete="name" value={f.adSoyad} onChange={yaz('adSoyad')} hata={eksik.adSoyad} />
        <Alan etiket={tr.giris.alan.firmaAdi} autoComplete="organization" value={f.firmaAdi} onChange={yaz('firmaAdi')} hata={eksik.firmaAdi} />
        <Alan etiket={tr.giris.alan.eposta} type="email" autoComplete="email" value={f.eposta} onChange={yaz('eposta')} hata={eksik.eposta} />
        <Alan etiket={tr.giris.alan.sifre} type="password" autoComplete="new-password" value={f.sifre} onChange={yaz('sifre')} hata={eksik.sifre} ipucu={tr.giris.alan.sifreIpucu} />
        <Gonder mesgul={mesgul}>{tr.giris.hesabiOlustur}</Gonder>
      </form>
      <div className="gk-alt">
        <span>
          {tr.giris.hesabinVarMi}{' '}
          <Link className="baglanti" to="/giris" state={konum.state}>{tr.giris.girisYapin}</Link>
        </span>
      </div>
    </>
  )
}
