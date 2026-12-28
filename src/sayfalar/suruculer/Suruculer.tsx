import { useMemo, useState } from 'react'
import { useFilo } from '../../filo/FiloBaglami'
import { surucuAra } from '../../filo/kural'
import { filoOzeti } from '../../filo/ozet'
import type { SurucuGirdi, SurucuKaydi } from '../../filo/tipler'
import { useKart } from '../../kabuk/kart'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { useKaynak, useVeri } from '../../veri/KaynakBaglami'
import { AltBilgi, BosListe, DurumRozeti, SatirIslemleri, SeferHucresi, sayfala, useListe } from '../filo/parcalar'
import { SurucuKarti } from './SurucuKarti'

type Durum = 'musait' | 'seferde'
const durumlar: Durum[] = ['musait', 'seferde']
const t = tr.suruculer
const basHarfler = (ad: string): string => ad.split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join('').toLocaleUpperCase('tr')

export function Suruculer() {
  const { suruculer: kaynak, yazabilir, kimlikGorur } = useFilo()
  const veri = useKaynak()
  const seferler = useVeri((k) => k.seferler({ sayfaBoyu: 0 }), [])
  const { liste, hata, mesgul, yukle, yap } = useListe(kaynak)
  const [ara, setAra] = useState('')
  const [durum, setDurum] = useState<Durum | undefined>()
  const [silinenler, setSilinenler] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const [silinecek, setSilinecek] = useState<string | null>(null)
  const { kart, ac: kartAc, kapat: kartKapat, kapatIstegi, yeniDugme, odakYoksaDon } = useKart<SurucuKaydi>()

  const ozet = useMemo(() => filoOzeti(seferler.durum === 'hazir' ? seferler.veri.satirlar : [], veri.bugun()), [seferler, veri])
  const gorunen = (s: SurucuKaydi): Durum => (ozet.surucu.get(s.id)?.acik ? 'seferde' : 'musait')
  const etkinler = useMemo(() => (liste ?? []).filter((s) => !s.silindi), [liste])
  const gorunum = (liste ?? []).filter((s) => s.silindi === silinenler && surucuAra(s, ara))
  const suzulmus = durum ? gorunum.filter((s) => gorunen(s) === durum) : gorunum
  const { sayfa: gecerliSayfa, kayitlar } = sayfala(suzulmus, sayfa)
  const silinenSayisi = (liste ?? []).length - etkinler.length
  const say = (l: SurucuKaydi[], d: Durum) => l.filter((s) => gorunen(s) === d).length
  const enCok = etkinler.map((s) => ({ s, n: ozet.surucu.get(s.id)?.aySefer ?? 0 })).sort((a, b) => b.n - a.n)[0]
  const suzgecDegisti = () => {
    setSayfa(1)
    setSilinecek(null)
  }
  const kaydet = async (g: SurucuGirdi) => {
    if (kart?.mod === 'duzenle' && kart.kayit) await kaynak.guncelle(kart.kayit.id, g)
    else await kaynak.ekle(g)
    kartKapat()
    await yukle()
    odakYoksaDon()
  }
  const isle = (is: () => Promise<void>) => {
    setSilinecek(null)
    void yap(is)
  }
  const sayi = (n: number) => (liste ? n : '—')

  return (
    <>
      <h1 className="gizli">{t.baslik}</h1>
      <div className="k4 ikili">
        <div className="card kpi kutu altin" data-testid="toplam-surucu">
          <span className="ik"><Simge ad="id" /></span>
          <div><div className="l altin">{t.kart.toplam}</div><div className="v">{sayi(etkinler.length)}</div><div className="d">{t.kart.toplamAlt}</div></div>
        </div>
        <div className="card kpi kutu yesil" data-testid="musait-surucu">
          <span className="ik"><Simge ad="check" /></span>
          <div><div className="l yesil">{tr.aracDurumu.musait}</div><div className="v">{sayi(say(etkinler, 'musait'))}</div><div className="d">{t.kart.musaitAlt}</div></div>
        </div>
        <div className="card kpi kutu mavi" data-testid="seferde-surucu">
          <span className="ik"><Simge ad="truck" /></span>
          <div><div className="l mavi">{tr.aracDurumu.seferde}</div><div className="v">{sayi(say(etkinler, 'seferde'))}</div><div className="d">{t.kart.seferdeAlt(ozet.acikSefer)}</div></div>
        </div>
        <div className="card kpi kutu turuncu" data-testid="en-cok-sefer">
          <span className="ik"><Simge ad="up" /></span>
          <div><div className="l turuncu">{t.kart.enCok}</div><div className="v kisa">{enCok && enCok.n > 0 ? enCok.s.ad : '—'}</div><div className="d">{enCok && enCok.n > 0 ? t.kart.enCokAlt(enCok.n) : t.kart.seferBekler}</div></div>
        </div>
      </div>

      <div className="card fbar">
        <label className="inp ara">
          <Simge ad="search" />
          <input type="search" value={ara} placeholder={t.ara} aria-label={t.ara} onChange={(e) => { setAra(e.target.value); suzgecDegisti() }} />
        </label>
        <div className="seg kaydir" role="group" aria-label={t.durumSuzgeci}>
          <button aria-pressed={!durum} onClick={() => { setDurum(undefined); suzgecDegisti() }}>{tr.genel.tumu} · {gorunum.length}</button>
          {durumlar.map((x) => (
            <button key={x} aria-pressed={durum === x} onClick={() => { setDurum(x); suzgecDegisti() }}>{tr.aracDurumu[x]} · {say(gorunum, x)}</button>
          ))}
        </div>
        <span className="sp" />
        <button className="btn" aria-pressed={silinenler} onClick={() => { setSilinenler(!silinenler); suzgecDegisti() }}>
          {tr.kayit.silinenler}{silinenSayisi > 0 && ` · ${silinenSayisi}`}
        </button>
        <button className="btn" disabled title={tr.kayit.excelYakinda}>{tr.kayit.excel}</button>
        {yazabilir && (
          <button ref={yeniDugme} className="btn gold" onClick={() => kartAc('yeni')}><Simge ad="plus" />{t.yeni}</button>
        )}
      </div>

      {hata && <p className="form-hata" role="alert">{hata}</p>}
      <div className="card" style={{ overflow: 'hidden' }}>
        {suzulmus.length === 0 ? (
          <BosListe yukleniyor={liste === null} silinenler={silinenler} kayitVar={etkinler.length > 0} yazabilir={yazabilir} yazi={t} ekle={() => kartAc('yeni')} />
        ) : (
          <>
            <div className="tablo">
              <table className="cari-tablo kayit-tablo">
                <thead>
                  <tr>
                    <th>{t.sutun.surucu}</th>
                    <th className="dar-gizle">{t.sutun.telefon}</th>
                    <th className="durum-sutunu">{t.sutun.durum}</th>
                    <th className="orta-gizle">{t.sutun.sefer}</th>
                    <th className="r orta-gizle">{t.sutun.aySefer}</th>
                    <th className="r">{t.sutun.islem}</th>
                  </tr>
                </thead>
                <tbody>
                  {kayitlar.map((s) => {
                    const o = ozet.surucu.get(s.id)
                    return (
                      <tr key={s.id}>
                        <th scope="row">
                          <div className="cari-ad">
                            <span className="av2" aria-hidden="true">{basHarfler(s.ad)}</span>
                            <span>
                              <b>{s.ad}</b>
                              {s.telefon && <small className="dar-goster" aria-hidden="true">{s.telefon}</small>}
                            </span>
                          </div>
                        </th>
                        <td className="dar-gizle">{s.telefon || tr.kayit.yok}</td>
                        <td className="durum-sutunu"><DurumRozeti durum={gorunen(s)} /></td>
                        <td className="orta-gizle"><SeferHucresi ozet={o} /></td>
                        <td className="r orta-gizle">{o?.aySefer || tr.kayit.yok}</td>
                        <td className="r">
                          <SatirIslemleri etiket={{ gor: t.gor(s.ad), duzenle: t.duzenle(s.ad), sil: t.sil(s.ad), geriAl: t.geriAl(s.ad) }}
                            yazabilir={yazabilir} silindi={s.silindi} onayda={silinecek === s.id} mesgul={mesgul}
                            gor={() => kartAc('gor', s)} duzenle={() => kartAc('duzenle', s)} silIste={() => setSilinecek(s.id)} silVazgec={() => setSilinecek(null)}
                            sil={() => isle(() => kaynak.sil([s.id]))} geriAl={() => isle(() => kaynak.geriAl([s.id]))} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <AltBilgi toplam={suzulmus.length} sayfa={gecerliSayfa} sayfaSec={setSayfa} yazi={t.altBilgi} />
          </>
        )}
      </div>

      {kart && (
        <SurucuKarti key={`${kart.mod}-${kart.kayit?.id ?? 'yeni'}`} mod={kart.mod} surucu={kart.kayit} duzenlenebilir={yazabilir && !kart.kayit?.silindi} kimlikGorur={kimlikGorur}
          kapatIstegi={kapatIstegi} kaydet={kaydet} duzenle={() => kartAc('duzenle', kart.kayit)} kapat={kartKapat} />
      )}
    </>
  )
}
