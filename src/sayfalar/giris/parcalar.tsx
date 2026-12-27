import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../../kabuk/UstMenu'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'

/** Giriş, kayıt ve benzeri sayfaların çerçevesi: solda tanıtım, sağda form kartı. */
export function GirisKabugu({ children }: { children?: ReactNode }) {
  return (
    <div className="gk">
      <aside className="gk-sol">
        <Logo />
        <div className="tanitim">
          <h2>{tr.giris.tanitimBaslik}</h2>
          <ul>
            {tr.giris.tanitim.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <Link className="baglanti tanitim" to="/demo">
          {tr.giris.demoGez} →
        </Link>
      </aside>
      <main className="gk-sag">
        <div className="card gk-kart">{children ?? <Outlet />}</div>
      </main>
    </div>
  )
}

export function Alan({ etiket, hata, ipucu, ...giris }: { etiket: string; hata?: string; ipucu?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="girdi">
      <label htmlFor={id}>{etiket}</label>
      <input id={id} aria-invalid={hata ? true : undefined} aria-describedby={hata ? `${id}-h` : ipucu ? `${id}-i` : undefined} {...giris} />
      {hata ? (
        <small id={`${id}-h`} className="hata">{hata}</small>
      ) : ipucu ? (
        <small id={`${id}-i`}>{ipucu}</small>
      ) : null}
    </div>
  )
}

/** Form gönderimi: meşgul durumu ve sunucudan gelen hatanın Türkçe metni. */
export function useIslem() {
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const calistir = async (is: () => Promise<void>) => {
    setMesgul(true)
    setHata(null)
    try {
      await is()
    } catch (e) {
      setHata(hataMetni(e))
    } finally {
      setMesgul(false)
    }
  }
  return { mesgul, hata, calistir }
}

export const FormHatasi = ({ metin }: { metin: string | null }) =>
  metin ? <p className="form-hata" role="alert">{metin}</p> : null

export function Gonder({ mesgul, children }: { mesgul: boolean; children: ReactNode }) {
  return (
    <button className="btn gold genis" type="submit" disabled={mesgul}>
      {mesgul ? tr.giris.gonderiliyor : children}
    </button>
  )
}
