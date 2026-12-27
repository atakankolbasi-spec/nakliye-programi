import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { tr } from '../../metin/tr'
import { useOturum } from '../../oturum/OturumBaglami'
import type { Rol } from '../../oturum/tipler'
import { adGecerli, epostaGecerli, sifreGecerli } from '../../oturum/yetki'
import { Alan, FormHatasi, GirisKabugu, Gonder, useIslem } from './parcalar'

type Bilgi = { durum: 'yukleniyor' } | { durum: 'gecersiz' } | { durum: 'hazir'; firmaAdi: string; rol: Rol }

/** Davet linki buraya gelir: yeni kişi hesap açar, hesabı olan firmasız kişi daveti kabul eder. */
export function DavetKabul() {
  const { kod = '' } = useParams()
  const { oturum, yukleniyor, kaynak, ayarla } = useOturum()
  const git = useNavigate()
  const [bilgi, setBilgi] = useState<Bilgi>({ durum: 'yukleniyor' })
  const [f, setF] = useState({ adSoyad: '', eposta: '', sifre: '' })
  const [eksik, setEksik] = useState<Partial<Record<keyof typeof f, string>>>({})
  const { mesgul, hata, calistir } = useIslem()
  const yaz = (alan: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [alan]: e.target.value })

  useEffect(() => {
    let gecerli = true
    kaynak.davetBilgisi(kod).then(
      (b) => gecerli && setBilgi(b ? { durum: 'hazir', ...b } : { durum: 'gecersiz' }),
      () => gecerli && setBilgi({ durum: 'gecersiz' }),
    )
    return () => {
      gecerli = false
    }
  }, [kaynak, kod])
  useEffect(() => {
    if (oturum) setF((o) => ({ ...o, adSoyad: o.adSoyad || oturum.kullanici.adSoyad }))
  }, [oturum])

  if (yukleniyor || bilgi.durum === 'yukleniyor') return null
  if (oturum?.firma) {
    return (
      <GirisKabugu>
        <h1>{tr.davet.baslik}</h1>
        <p className="alt">{tr.davet.zatenUye(oturum.firma.ad)}</p>
        <Link className="btn gold genis" to="/">{tr.menu.pano}</Link>
      </GirisKabugu>
    )
  }
  if (bilgi.durum === 'gecersiz') {
    return (
      <GirisKabugu>
        <h1>{tr.davet.baslik}</h1>
        <p className="alt">{tr.davet.gecersiz}</p>
        <Link className="baglanti" to="/giris">{tr.giris.giriseDon}</Link>
      </GirisKabugu>
    )
  }

  const gonder = (e: FormEvent) => {
    e.preventDefault()
    const yeni = {
      adSoyad: adGecerli(f.adSoyad) ? undefined : tr.giris.eksik.adSoyad,
      eposta: oturum || epostaGecerli(f.eposta) ? undefined : tr.giris.eksik.eposta,
      sifre: oturum || sifreGecerli(f.sifre) ? undefined : tr.giris.eksik.sifreKisa,
    }
    setEksik(yeni)
    if (Object.values(yeni).some(Boolean)) return
    void calistir(async () => {
      ayarla(oturum ? await kaynak.davetKabul(kod, f.adSoyad) : await kaynak.kayit({ ...f, davetKodu: kod }))
      git('/', { replace: true })
    })
  }

  return (
    <GirisKabugu>
      <h1>{tr.davet.baslik}</h1>
      <p className="alt">{tr.davet.aciklama(bilgi.firmaAdi, tr.rol[bilgi.rol])}</p>
      <form className="form" onSubmit={gonder} onChange={() => setEksik({})} noValidate>
        <FormHatasi metin={hata} />
        <Alan etiket={tr.giris.alan.adSoyad} autoComplete="name" value={f.adSoyad} onChange={yaz('adSoyad')} hata={eksik.adSoyad} />
        {!oturum && (
          <>
            <Alan etiket={tr.giris.alan.eposta} type="email" autoComplete="email" value={f.eposta} onChange={yaz('eposta')} hata={eksik.eposta} />
            <Alan etiket={tr.giris.alan.sifre} type="password" autoComplete="new-password" value={f.sifre} onChange={yaz('sifre')} hata={eksik.sifre} ipucu={tr.giris.alan.sifreIpucu} />
          </>
        )}
        <Gonder mesgul={mesgul}>{oturum ? tr.davet.kabulEt : tr.davet.katil}</Gonder>
      </form>
      {!oturum && (
        <div className="gk-alt">
          <span>
            {tr.giris.hesabinVarMi}{' '}
            <Link className="baglanti" to="/giris" state={{ donus: `/davet/${kod}` }}>{tr.giris.girisYapin}</Link>
          </span>
        </div>
      )}
    </GirisKabugu>
  )
}
