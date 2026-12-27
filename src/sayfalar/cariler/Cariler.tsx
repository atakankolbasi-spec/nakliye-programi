import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCariler } from '../../cari/CariBaglami'
import { cariAra, gorunenAd } from '../../cari/kural'
import { cariOzeti } from '../../cari/ozet'
import type { CariGirdi, CariKaydi, CariTuru } from '../../cari/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'
import { useKaynak, useVeri } from '../../veri/KaynakBaglami'
import { kisaPara } from '../pano/AnaPano'
import { CariKarti, type KartModu } from './CariKarti'

const SAYFA_BOYU = 10
const turler: CariTuru[] = ['musteri', 'tedarikci', 'ikisi']
const t = tr.cariler
const basHarfler = (ad: string): string => ad.split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join('').toLocaleUpperCase('tr')

export function Cariler() {
  const { kaynak, yazabilir } = useCariler()
  const veri = useKaynak()
  const seferler = useVeri((k) => k.seferler({ sayfaBoyu: 0 }), [])
  const [liste, setListe] = useState<CariKaydi[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [ara, setAra] = useState('')
  const [tur, setTur] = useState<CariTuru | undefined>()
  const [silinenler, setSilinenler] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [kart, setKart] = useState<{ mod: KartModu; cari?: CariKaydi } | null>(null)
  /** Silme onayı bekleyen cariler: tek satır ya da 'toplu'. */
  const [silinecek, setSilinecek] = useState<string | 'toplu' | null>(null)

  const yukle = useCallback(async () => {
    try {
      setListe(await kaynak.liste())
    } catch (e) {
      setHata(hataMetni(e))
      setListe((o) => o ?? [])
    }
  }, [kaynak])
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
    setSilinecek(null)
    setSecili(new Set())
    await yukle()
    setMesgul(false)
  }
  /** Kartı açan düğme; kart kapanınca klavye odağı oraya döner. */
  const tetikleyen = useRef<HTMLElement | null>(null)
  const yeniDugme = useRef<HTMLButtonElement>(null)
  const [kapatIstegi, setKapatIstegi] = useState(0)
  const acik = kart !== null
  const kartAc = (mod: KartModu, cari?: CariKaydi) => {
    if (!acik) tetikleyen.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setKart({ mod, cari })
  }
  const odakDon = useCallback(() => {
    const hedef = tetikleyen.current?.isConnected ? tetikleyen.current : yeniDugme.current
    hedef?.focus()
  }, [])
  const kaydet = async (g: CariGirdi) => {
    if (kart?.mod === 'duzenle' && kart.cari) await kaynak.guncelle(kart.cari.id, g)
    else await kaynak.ekle(g)
    setKart(null)
    await yukle()
    // Kartı açan düğme liste yenilenince kaybolduysa (boş liste düğmesi) odak "Yeni Cari"ye gider.
    if (!document.activeElement || document.activeElement === document.body) requestAnimationFrame(odakDon)
  }
  const kartKapat = useCallback(() => setKart(null), [])
  // Kart açıkken tarayıcının geri tuşu sayfadan çıkmaz; kartı kapatmayı dener (değişiklik varsa sorar).
  useEffect(() => {
    if (!acik) return
    const isaretle = () => window.history.pushState({ ...(window.history.state as object | null), cariKarti: true }, '')
    const geri = () => {
      isaretle()
      setKapatIstegi((n) => n + 1)
    }
    isaretle()
    window.addEventListener('popstate', geri)
    return () => {
      window.removeEventListener('popstate', geri)
      if ((window.history.state as { cariKarti?: boolean } | null)?.cariKarti) window.history.back()
      odakDon()
    }
  }, [acik, odakDon])

  const ozet = useMemo(() => cariOzeti(seferler.durum === 'hazir' ? seferler.veri.satirlar : [], veri.bugun()), [seferler, veri])
  const etkinler = useMemo(() => (liste ?? []).filter((c) => !c.silindi), [liste])
  const gorunum = useMemo(() => (liste ?? []).filter((c) => c.silindi === silinenler && cariAra(c, ara)), [liste, silinenler, ara])
  const suzulmus = tur ? gorunum.filter((c) => c.tur === tur) : gorunum
  const sonSayfa = Math.max(1, Math.ceil(suzulmus.length / SAYFA_BOYU))
  const gecerliSayfa = Math.min(sayfa, sonSayfa)
  const sayfadakiler = suzulmus.slice((gecerliSayfa - 1) * SAYFA_BOYU, gecerliSayfa * SAYFA_BOYU)
  const say = (liste: CariKaydi[], x: CariTuru) => liste.filter((c) => c.tur === x).length
  const silinenSayisi = (liste ?? []).length - etkinler.length
  const seferVar = ozet.cari.size > 0
  const enYuksek = etkinler.map((c) => ({ c, ciro: ozet.cari.get(c.id)?.ciro ?? 0 })).sort((a, b) => b.ciro - a.ciro)[0]
  const vadeliler = etkinler.filter((c) => c.tur !== 'tedarikci')
  const ortVade = vadeliler.length ? Math.round(vadeliler.reduce((a, c) => a + c.vadeGun, 0) / vadeliler.length) : null
  const hepsiSecili = sayfadakiler.length > 0 && sayfadakiler.every((c) => secili.has(c.id))
  const sec = (idler: string[], acik: boolean) =>
    setSecili((o) => {
      const y = new Set(o)
      for (const id of idler) acik ? y.add(id) : y.delete(id)
      return y
    })
  const filtreDegisti = () => {
    setSayfa(1)
    setSecili(new Set())
    setSilinecek(null)
  }
  const onay = (calistir: () => void) => (
    <span className="onay">
      <button className="btn kirmizi" disabled={mesgul} onClick={calistir}>{t.silOnay}</button>
      <button className="btn" onClick={() => setSilinecek(null)}>{tr.genel.vazgec}</button>
    </span>
  )

  return (
    <>
      <h1 className="gizli">{t.baslik}</h1>
      <div className="k4 ikili">
        <div className="card kpi" data-testid="toplam-cari">
          <div><div className="l altin">{t.kart.toplam}</div><div className="v">{liste ? etkinler.length : '—'}</div><div className="d">{t.turSayim(say(etkinler, 'musteri'), say(etkinler, 'tedarikci'), say(etkinler, 'ikisi'))}</div></div>
        </div>
        <div className="card kpi">
          <div><div className="l yesil">{t.kart.buAy}</div><div className="v">{seferVar ? ozet.buAyCari : '—'}</div><div className="d">{seferVar ? t.kart.buAyAlt(ozet.buAySefer) : t.kart.seferBekler}</div></div>
        </div>
        <div className="card kpi" data-testid="yil-ciro">
          <div><div className="l mavi">{t.kart.ciro}</div><div className="v">{seferVar ? kisaPara(ozet.yilCiro) : '—'}</div><div className="d">{seferVar && enYuksek && enYuksek.ciro > 0 ? t.kart.enYuksek(gorunenAd(enYuksek.c)) : t.kart.seferBekler}</div></div>
        </div>
        <div className="card kpi">
          <div><div className="l turuncu">{t.kart.vade}</div><div className="v">{ortVade === null ? '—' : t.gun(ortVade)}</div><div className="d">{t.kart.vadeAlt}</div></div>
        </div>
      </div>

      <div className="card fbar">
        <label className="inp ara">
          <Simge ad="search" />
          <input type="search" value={ara} placeholder={t.ara} aria-label={t.ara} onChange={(e) => { setAra(e.target.value); filtreDegisti() }} />
        </label>
        <div className="seg kaydir" role="group" aria-label={t.tur}>
          <button aria-pressed={!tur} onClick={() => { setTur(undefined); filtreDegisti() }}>{tr.genel.tumu} · {gorunum.length}</button>
          {turler.map((x) => (
            <button key={x} aria-pressed={tur === x} onClick={() => { setTur(x); filtreDegisti() }}>{tr.cariTuru[x]} · {say(gorunum, x)}</button>
          ))}
        </div>
        <span className="sp" />
        <button className="btn" aria-pressed={silinenler} onClick={() => { setSilinenler(!silinenler); filtreDegisti() }}>
          {t.silinenler}{silinenSayisi > 0 && ` · ${silinenSayisi}`}
        </button>
        <button className="btn" disabled title={t.excelYakinda}>{t.excel}</button>
        {yazabilir && (
          <button ref={yeniDugme} className="btn gold" onClick={() => kartAc('yeni')}><Simge ad="plus" />{t.yeni}</button>
        )}
      </div>

      {hata && <p className="form-hata" role="alert">{hata}</p>}
      <div className="card" style={{ overflow: 'hidden' }}>
        {liste === null ? (
          <p className="bos">{tr.genel.yukleniyor}</p>
        ) : suzulmus.length === 0 ? (
          silinenler ? (
            <p className="bos">{t.silinenYok}</p>
          ) : etkinler.length > 0 ? (
            <p className="bos">{t.bulunamadi}</p>
          ) : (
            <div className="bos-durum">
              <b>{t.bosBaslik}</b>
              <span>{yazabilir ? t.bosAciklama : t.bosSaltOkunur}</span>
              {yazabilir && <button className="btn gold" onClick={() => kartAc('yeni')}><Simge ad="plus" />{t.ilkCari}</button>}
            </div>
          )
        ) : (
          <>
            {yazabilir && secili.size > 0 && (
              <div className="secili">
                <b>{t.secildi(secili.size)}</b>
                {silinenler ? (
                  <button className="btn" disabled={mesgul} onClick={() => void yap(() => kaynak.geriAl([...secili]))}>{t.secilenleriGeriAl}</button>
                ) : silinecek === 'toplu' ? (
                  onay(() => void yap(() => kaynak.sil([...secili])))
                ) : (
                  <button className="btn kirmizi" onClick={() => setSilinecek('toplu')}>{t.secilenleriSil}</button>
                )}
              </div>
            )}
            <div className="tablo">
              <table className="cari-tablo">
                <thead>
                  <tr>
                    {yazabilir && (
                      <th className="dar"><input type="checkbox" aria-label={t.hepsiniSec} checked={hepsiSecili} onChange={(e) => sec(sayfadakiler.map((c) => c.id), e.target.checked)} /></th>
                    )}
                    <th>{t.sutun.cari}</th>
                    <th className="dar-gizle">{t.sutun.tur}</th>
                    <th className="orta-gizle">{t.sutun.yetkili}</th>
                    <th className="dar-gizle">{t.sutun.sehir}</th>
                    <th className="r orta-gizle">{t.sutun.vade}</th>
                    <th className="r orta-gizle">{t.sutun.sefer}</th>
                    <th className="r dar-gizle">{t.sutun.ciro}</th>
                    <th className="r">{t.sutun.islem}</th>
                  </tr>
                </thead>
                <tbody>
                  {sayfadakiler.map((c) => {
                    const ad = gorunenAd(c)
                    const o = ozet.cari.get(c.id)
                    const altSatir = [c.kisaAd && c.unvan !== c.kisaAd ? c.unvan : '', t.vergi(c.vergiDairesi, c.vergiNo)].filter(Boolean).join(' · ')
                    return (
                      <tr key={c.id}>
                        {yazabilir && (
                          <td className="dar"><input type="checkbox" aria-label={t.secEtiketi(ad)} checked={secili.has(c.id)} onChange={(e) => sec([c.id], e.target.checked)} /></td>
                        )}
                        <th scope="row">
                          <div className="cari-ad">
                            <span className="av2" aria-hidden="true">{basHarfler(ad)}</span>
                            <span>
                              <b>{ad}</b>
                              {altSatir && <small>{altSatir}</small>}
                              <span className={`tur ${c.tur} dar-goster`} aria-hidden="true">{tr.cariTuru[c.tur]}</span>
                            </span>
                          </div>
                        </th>
                        <td className="dar-gizle"><span className={`tur ${c.tur}`}>{tr.cariTuru[c.tur]}</span></td>
                        <td className="orta-gizle">{c.yetkili || '—'}{c.telefon && <small>{c.telefon}</small>}</td>
                        <td className="dar-gizle">{c.sehir || '—'}</td>
                        <td className="r orta-gizle">{t.gun(c.vadeGun)}</td>
                        <td className="r orta-gizle">{o ? o.sefer : '—'}</td>
                        <td className="r dar-gizle"><b>{o && o.ciro > 0 ? kisaPara(o.ciro) : '—'}</b></td>
                        <td className="r">
                          {silinecek === c.id ? (
                            onay(() => void yap(() => kaynak.sil([c.id])))
                          ) : (
                            <span className="isl">
                              <button aria-label={t.gor(ad)} title={t.gor(ad)} onClick={() => kartAc('gor', c)}><Simge ad="eye" /></button>
                              {yazabilir && !c.silindi && (
                                <>
                                  <button aria-label={t.duzenle(ad)} title={t.duzenle(ad)} onClick={() => kartAc('duzenle', c)}><Simge ad="edit" /></button>
                                  <button className="sil" aria-label={t.sil(ad)} title={t.sil(ad)} onClick={() => setSilinecek(c.id)}><Simge ad="trash" /></button>
                                </>
                              )}
                              {yazabilir && c.silindi && (
                                <button aria-label={t.geriAl(ad)} title={t.geriAl(ad)} disabled={mesgul} onClick={() => void yap(() => kaynak.geriAl([c.id]))}><Simge ad="undo" /></button>
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="foot">
              <span>{t.altBilgi(suzulmus.length, (gecerliSayfa - 1) * SAYFA_BOYU + 1, Math.min(gecerliSayfa * SAYFA_BOYU, suzulmus.length))}</span>
              {sonSayfa > 1 && (
                <span className="pg">
                  <button aria-label={tr.seferler.oncekiSayfa} disabled={gecerliSayfa <= 1} onClick={() => setSayfa(gecerliSayfa - 1)}>‹</button>
                  {Array.from({ length: sonSayfa }, (_, i) => i + 1).filter((n) => n === 1 || n === sonSayfa || Math.abs(n - gecerliSayfa) <= 1).map((n) => (
                    <button key={n} aria-current={n === gecerliSayfa ? 'page' : undefined} onClick={() => setSayfa(n)}>{n}</button>
                  ))}
                  <button aria-label={tr.seferler.sonrakiSayfa} disabled={gecerliSayfa >= sonSayfa} onClick={() => setSayfa(gecerliSayfa + 1)}>›</button>
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {kart && (
        <CariKarti key={`${kart.mod}-${kart.cari?.id ?? 'yeni'}`} mod={kart.mod} cari={kart.cari} duzenlenebilir={yazabilir && !kart.cari?.silindi}
          kapatIstegi={kapatIstegi} kaydet={kaydet} duzenle={() => kartAc('duzenle', kart.cari)} kapat={kartKapat} />
      )}
    </>
  )
}
