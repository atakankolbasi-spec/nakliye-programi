import { useCallback, useEffect, useState } from 'react'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { useOturum } from '../../oturum/OturumBaglami'
import type { Davet, Rol, Uye } from '../../oturum/tipler'
import { yonetebilir } from '../../oturum/yetki'
import { tarihYaz } from '../seferler/SeferSatiri'

const roller: Rol[] = ['yonetici', 'operasyon', 'goruntuleyici']
const davetLinki = (kod: string) => `${window.location.origin}/davet/${kod}`

export function Kullanicilar() {
  const { oturum, kaynak, yenile } = useOturum()
  const yonetici = yonetebilir(oturum?.rol ?? null)
  const [uyeler, setUyeler] = useState<Uye[] | null>(null)
  const [davetler, setDavetler] = useState<Davet[]>([])
  const [hata, setHata] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [davetRolu, setDavetRolu] = useState<Rol>('operasyon')
  const [yeniDavet, setYeniDavet] = useState<Davet | null>(null)
  const [kopyalandi, setKopyalandi] = useState(false)
  const [cikarilacak, setCikarilacak] = useState<string | null>(null)

  const yukle = useCallback(async () => {
    try {
      const [u, d] = await Promise.all([kaynak.uyeler(), yonetici ? kaynak.davetler() : Promise.resolve([])])
      setUyeler(u)
      setDavetler(d)
    } catch (e) {
      setHata(hataMetni(e))
      setUyeler((o) => o ?? [])
    }
  }, [kaynak, yonetici])
  useEffect(() => {
    void yukle()
  }, [yukle])

  /** Bir işlemi yapar, hata olursa gösterir, sonunda listeyi tazeler. */
  const yap = async (is: () => Promise<void>) => {
    setMesgul(true)
    setHata(null)
    try {
      await is()
    } catch (e) {
      setHata(hataMetni(e))
    }
    await yukle()
    setMesgul(false)
  }
  const rolDegistir = (u: Uye, rol: Rol) =>
    yap(async () => {
      await kaynak.rolDegistir(u.kullaniciId, rol)
      if (u.kullaniciId === oturum?.kullanici.id) await yenile()
    })
  const cikar = (u: Uye) =>
    yap(async () => {
      setCikarilacak(null)
      await kaynak.uyeCikar(u.kullaniciId)
    })
  const davetOlustur = () =>
    yap(async () => {
      setKopyalandi(false)
      setYeniDavet(await kaynak.davetOlustur(davetRolu))
    })
  const davetIptal = (d: Davet) =>
    yap(async () => {
      await kaynak.davetIptal(d.kod)
      if (yeniDavet?.kod === d.kod) setYeniDavet(null)
    })
  const kopyala = async (kod: string) => {
    try {
      await navigator.clipboard.writeText(davetLinki(kod))
      setKopyalandi(true)
    } catch {
      setKopyalandi(false)
    }
  }

  return (
    <>
      <h1 className="sayfa-baslik">{tr.kullanicilar.baslik}</h1>
      {hata && <p className="form-hata" role="alert">{hata}</p>}
      <div className="card" style={{ overflow: 'hidden' }}>
        {uyeler === null ? (
          <p className="bos">{tr.genel.yukleniyor}</p>
        ) : (
          <table className="tablo">
            <thead>
              <tr>
                <th>{tr.kullanicilar.sutun.ad}</th>
                <th>{tr.kullanicilar.sutun.eposta}</th>
                <th>{tr.kullanicilar.sutun.rol}</th>
                {yonetici && <th aria-label={tr.kullanicilar.sutun.islem} />}
              </tr>
            </thead>
            <tbody>
              {uyeler.map((u) => {
                const ben = u.kullaniciId === oturum?.kullanici.id
                return (
                  <tr key={u.kullaniciId}>
                    <td>
                      <b>{u.adSoyad}</b> {ben && <small className="soluk">{tr.kullanicilar.siz}</small>}
                    </td>
                    <td>{u.eposta}</td>
                    <td>
                      {yonetici ? (
                        <select className="secim" aria-label={tr.kullanicilar.rolEtiketi(u.adSoyad)} value={u.rol} disabled={mesgul} onChange={(e) => void rolDegistir(u, e.target.value as Rol)}>
                          {roller.map((r) => (
                            <option key={r} value={r}>{tr.rol[r]}</option>
                          ))}
                        </select>
                      ) : (
                        tr.rol[u.rol]
                      )}
                    </td>
                    {yonetici && (
                      <td className="r">
                        {ben ? null : cikarilacak === u.kullaniciId ? (
                          <span className="onay">
                            <button className="btn kirmizi" disabled={mesgul} onClick={() => void cikar(u)}>{tr.kullanicilar.cikarOnay}</button>
                            <button className="btn" onClick={() => setCikarilacak(null)}>{tr.genel.vazgec}</button>
                          </span>
                        ) : (
                          <button className="btn" aria-label={tr.kullanicilar.cikarEtiketi(u.adSoyad)} disabled={mesgul} onClick={() => setCikarilacak(u.kullaniciId)}>
                            {tr.kullanicilar.cikar}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="soluk">{roller.map((r) => `${tr.rol[r]}: ${tr.rolAciklama[r]}`).join(' · ')}</p>

      {yonetici && (
        <>
          <h2 className="h"><i />{tr.kullanicilar.davetBaslik}</h2>
          <div className="card davet">
            <p className="soluk">{tr.kullanicilar.davetAciklama}</p>
            <div className="davet-satir">
              <select className="secim" aria-label={tr.kullanicilar.davetRolu} value={davetRolu} onChange={(e) => setDavetRolu(e.target.value as Rol)}>
                {roller.map((r) => (
                  <option key={r} value={r}>{tr.rol[r]}</option>
                ))}
              </select>
              <button className="btn gold" disabled={mesgul} onClick={() => void davetOlustur()}>{tr.kullanicilar.davetOlustur}</button>
            </div>
            {yeniDavet && (
              <div className="davet-link">
                <input readOnly aria-label={tr.kullanicilar.davetLinki} value={davetLinki(yeniDavet.kod)} onFocus={(e) => e.target.select()} />
                <button className="btn" onClick={() => void kopyala(yeniDavet.kod)}>{kopyalandi ? tr.kullanicilar.kopyalandi : tr.kullanicilar.kopyala}</button>
              </div>
            )}
            {davetler.length > 0 && (
              <div data-testid="bekleyen-davetler">
                <h3>{tr.kullanicilar.bekleyen}</h3>
                <ul>
                  {davetler.map((d) => (
                    <li key={d.kod}>
                      <span>
                        <b>{tr.rol[d.rol]}</b> · {tr.kullanicilar.sonGun(tarihYaz(d.sonGecerlilik.slice(0, 10)))}
                      </span>
                      <span className="onay">
                        <button className="btn" onClick={() => void kopyala(d.kod)}>{tr.kullanicilar.kopyala}</button>
                        <button className="btn" disabled={mesgul} onClick={() => void davetIptal(d)}>{tr.kullanicilar.iptalEt}</button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}
