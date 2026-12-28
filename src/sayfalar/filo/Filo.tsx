import { useMemo, useState } from 'react'
import { useFilo } from '../../filo/FiloBaglami'
import { aracAra } from '../../filo/kural'
import { filoOzeti } from '../../filo/ozet'
import type { AracGirdi, AracKaydi, AracTuru, GorunenDurum } from '../../filo/tipler'
import { useKart } from '../../kabuk/kart'
import { Simge, type SimgeAdi } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { useKaynak, useVeri } from '../../veri/KaynakBaglami'
import { AracKarti } from './AracKarti'
import { AltBilgi, BosListe, DurumRozeti, SatirIslemleri, SeferHucresi, sayfala, useListe } from './parcalar'

const turler: AracTuru[] = ['cekici', 'dorse']
const durumlar: GorunenDurum[] = ['musait', 'seferde', 'bakimda']
const t = tr.filo

export function Filo() {
  const { araclar: kaynak, yazabilir } = useFilo()
  const veri = useKaynak()
  const seferler = useVeri((k) => k.seferler({ sayfaBoyu: 0 }), [])
  const { liste, hata, mesgul, yukle, yap } = useListe(kaynak)
  const [ara, setAra] = useState('')
  const [tur, setTur] = useState<AracTuru | undefined>()
  const [durum, setDurum] = useState<GorunenDurum | undefined>()
  const [silinenler, setSilinenler] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const [silinecek, setSilinecek] = useState<string | null>(null)
  const { kart, ac: kartAc, kapat: kartKapat, kapatIstegi, yeniDugme, odakYoksaDon } = useKart<AracKaydi>()

  const ozet = useMemo(() => filoOzeti(seferler.durum === 'hazir' ? seferler.veri.satirlar : [], veri.bugun()), [seferler, veri])
  /** Açık seferdeki araç "Seferde" görünür; değilse kayıttaki durumu (Müsait ya da Bakımda). */
  const gorunen = (a: AracKaydi): GorunenDurum => (ozet.arac.get(a.id)?.acik ? 'seferde' : a.durum)
  const etkinler = useMemo(() => (liste ?? []).filter((a) => !a.silindi), [liste])
  const gorunum = (liste ?? []).filter((a) => a.silindi === silinenler && aracAra(a, ara))
  const turdekiler = tur ? gorunum.filter((a) => a.tur === tur) : gorunum
  const suzulmus = durum ? turdekiler.filter((a) => gorunen(a) === durum) : turdekiler
  const { sayfa: gecerliSayfa, kayitlar } = sayfala(suzulmus, sayfa)
  const silinenSayisi = (liste ?? []).length - etkinler.length
  const say = (l: AracKaydi[], x: AracTuru) => l.filter((a) => a.tur === x).length
  const durumdakiler = (d: GorunenDurum) => etkinler.filter((a) => gorunen(a) === d)
  const suzgecDegisti = () => {
    setSayfa(1)
    setSilinecek(null)
  }
  const kaydet = async (g: AracGirdi) => {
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
  const kpi = (sinif: string, baslik: string, deger: number, alt: string, testId: string, simge: SimgeAdi) => (
    <div className={`card kpi kutu ${sinif}`} data-testid={testId}>
      <span className="ik"><Simge ad={simge} /></span>
      <div><div className={`l ${sinif}`}>{baslik}</div><div className="v">{liste ? deger : '—'}</div><div className="d">{alt}</div></div>
    </div>
  )
  const turAlt = (l: AracKaydi[]) => t.kart.turSayim(say(l, 'cekici'), say(l, 'dorse'))

  return (
    <>
      <h1 className="gizli">{t.baslik}</h1>
      <div className="k4 ikili">
        {kpi('altin', t.kart.toplam, etkinler.length, turAlt(etkinler), 'toplam-arac', 'truck')}
        {kpi('yesil', tr.aracDurumu.musait, durumdakiler('musait').length, turAlt(durumdakiler('musait')), 'musait-arac', 'check')}
        {kpi('mavi', tr.aracDurumu.seferde, durumdakiler('seferde').length, t.kart.seferdeAlt(ozet.acikSefer), 'seferde-arac', 'box')}
        {kpi('turuncu', tr.aracDurumu.bakimda, durumdakiler('bakimda').length, t.kart.bakimdaAlt, 'bakimda-arac', 'wrench')}
      </div>

      <div className="card fbar">
        <label className="inp ara">
          <Simge ad="search" />
          <input type="search" value={ara} placeholder={t.ara} aria-label={t.ara} onChange={(e) => { setAra(e.target.value); suzgecDegisti() }} />
        </label>
        <div className="seg kaydir" role="group" aria-label={t.tur}>
          <button aria-pressed={!tur} onClick={() => { setTur(undefined); suzgecDegisti() }}>{tr.genel.tumu} · {gorunum.length}</button>
          {turler.map((x) => (
            <button key={x} aria-pressed={tur === x} onClick={() => { setTur(x); suzgecDegisti() }}>{tr.aracTuru[x]} · {say(gorunum, x)}</button>
          ))}
        </div>
        <div className="seg kaydir" role="group" aria-label={t.durumSuzgeci}>
          <button aria-pressed={!durum} onClick={() => { setDurum(undefined); suzgecDegisti() }}>{t.herDurum}</button>
          {durumlar.map((x) => (
            <button key={x} aria-pressed={durum === x} onClick={() => { setDurum(x); suzgecDegisti() }}>{tr.aracDurumu[x]}</button>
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
                    <th>{t.sutun.plaka}</th>
                    <th className="dar-gizle">{t.sutun.tur}</th>
                    <th className="dar-gizle">{t.sutun.marka}</th>
                    <th className="durum-sutunu">{t.sutun.durum}</th>
                    <th className="orta-gizle">{t.sutun.sefer}</th>
                    <th className="r orta-gizle">{t.sutun.aySefer}</th>
                    <th className="r">{t.sutun.islem}</th>
                  </tr>
                </thead>
                <tbody>
                  {kayitlar.map((a) => {
                    const o = ozet.arac.get(a.id)
                    const markaModel = [a.marka, a.model].filter(Boolean).join(' ')
                    const alt = [a.modelYili, a.dorseTipi].filter(Boolean).join(' · ')
                    return (
                      <tr key={a.id}>
                        <th scope="row">
                          <span className="plaka">{a.plaka}</span>
                          <small className="dar-goster tur-alt" aria-hidden="true">{tr.aracTuru[a.tur]}</small>
                        </th>
                        <td className="dar-gizle">{tr.aracTuru[a.tur]}</td>
                        <td className="dar-gizle">{markaModel || tr.kayit.yok}{alt && <small>{alt}</small>}</td>
                        <td className="durum-sutunu"><DurumRozeti durum={gorunen(a)} /></td>
                        <td className="orta-gizle"><SeferHucresi ozet={o} /></td>
                        <td className="r orta-gizle">{o?.aySefer || tr.kayit.yok}</td>
                        <td className="r">
                          <SatirIslemleri etiket={{ gor: t.gor(a.plaka), duzenle: t.duzenle(a.plaka), sil: t.sil(a.plaka), geriAl: t.geriAl(a.plaka) }}
                            yazabilir={yazabilir} silindi={a.silindi} onayda={silinecek === a.id} mesgul={mesgul}
                            gor={() => kartAc('gor', a)} duzenle={() => kartAc('duzenle', a)} silIste={() => setSilinecek(a.id)} silVazgec={() => setSilinecek(null)}
                            sil={() => isle(() => kaynak.sil([a.id]))} geriAl={() => isle(() => kaynak.geriAl([a.id]))} />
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
        <AracKarti key={`${kart.mod}-${kart.kayit?.id ?? 'yeni'}`} mod={kart.mod} arac={kart.kayit} duzenlenebilir={yazabilir && !kart.kayit?.silindi}
          kapatIstegi={kapatIstegi} kaydet={kaydet} duzenle={() => kartAc('duzenle', kart.kayit)} kapat={kartKapat} />
      )}
    </>
  )
}
