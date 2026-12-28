import { useCallback, useEffect, useMemo, useState } from 'react'
import { panoOzeti, paraYaz, yuklemeTarihi } from '../../alan/hesap'
import type { Sefer, SeferDurumu } from '../../alan/tipler'
import { useCariler } from '../../cari/CariBaglami'
import { useFilo } from '../../filo/FiloBaglami'
import { useKart } from '../../kabuk/kart'
import { Simge, type SimgeAdi } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { kayittanSefer, olcuYaz, seferToplami } from '../../sefer/kural'
import { useOturum } from '../../oturum/OturumBaglami'
import type { BelgeFirmasi } from '../../sefer/belge'
import { useSeferler } from '../../sefer/SeferBaglami'
import type { SeferGirdi, SeferKaydi } from '../../sefer/tipler'
import { durumSay, seferSuz } from '../../veri/demo'
import { useKaynak } from '../../veri/KaynakBaglami'
import { BosListe, useListe } from '../filo/parcalar'
import { durumBilgisi, durumSirasi } from './durum'
import { Evrak, type BelgeTuru } from './belge/Evrak'
import { YuklemePlani } from './plan/YuklemePlani'
import { SeferDetay, seferGuzergahi, type Adlar } from './SeferDetay'
import { SeferKarti } from './SeferKarti'
import { tarihYaz } from './SeferSatiri'

const SAYFA_BOYU = 8
/** '2026-12-28' → '28.12'. Listede yer kazanmak için yıl yazılmaz; ayrıntıda tam tarih görünür. */
const kisaTarih = (iso: string): string => tarihYaz(iso).slice(0, 5)
const t = tr.seferler

/** 1 … 4 5 6 … 11 biçiminde sayfa numaraları. */
function sayfaNumaralari(sayfa: number, son: number): (number | '…')[] {
  const goster = new Set([1, son, sayfa - 1, sayfa, sayfa + 1].filter((n) => n >= 1 && n <= son))
  const sirali = [...goster].sort((a, b) => a - b)
  return sirali.flatMap((n, i) => (i > 0 && n - sirali[i - 1] > 1 ? ['…' as const, n] : [n]))
}

export function Seferler() {
  const { kaynak, yazabilir } = useSeferler()
  const veri = useKaynak()
  const { liste, hata, mesgul, yukle, yap } = useListe(kaynak)
  const cariler = useListe(useCariler().kaynak).liste
  const filo = useFilo()
  const araclar = useListe(filo.araclar).liste
  const suruculer = useListe(filo.suruculer).liste
  const [ara, setAra] = useState('')
  const [durum, setDurum] = useState<SeferDurumu | undefined>()
  const [silinenler, setSilinenler] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [belge, setBelge] = useState<BelgeTuru | null>(null)
  const [plan, setPlan] = useState(false)
  const [firma, setFirma] = useState<BelgeFirmasi>({ ad: '', adres: '', telefon: '' })
  const oturum = useOturum()
  useEffect(() => {
    let gecerli = true
    void veri.firma().then((f) => gecerli && setFirma({ ad: f.ad, adres: f.adres ?? '', telefon: f.telefon ?? '' }), () => undefined)
    return () => {
      gecerli = false
    }
  }, [veri])
  const belgeKapat = useCallback(() => setBelge(null), [])
  const planKapat = useCallback(() => setPlan(false), [])
  // Belge başlığını yalnızca yönetici değiştirir (asıl engel veritabanı kuralındadır).
  const firmaKaydet = oturum.oturum?.firma && oturum.oturum.rol === 'yonetici'
    ? async (adres: string, telefon: string) => oturum.ayarla(await oturum.kaynak.firmaBilgisiGuncelle(adres, telefon))
    : undefined
  const { kart, ac: kartAc, kapat: kartKapat, kapatIstegi, yeniDugme, odakYoksaDon } = useKart<SeferKaydi>()

  const adlar: Adlar = useMemo(() => ({
    cari: (id) => { const c = cariler?.find((x) => x.id === id); return c ? c.kisaAd || c.unvan : tr.kayit.yok },
    plaka: (id) => araclar?.find((x) => x.id === id)?.plaka ?? tr.kayit.yok,
    surucu: (id) => suruculer?.find((x) => x.id === id)?.ad ?? tr.kayit.yok,
  }), [cariler, araclar, suruculer])
  const sozluk = useMemo(() => ({
    cariler: (cariler ?? []).map((c) => ({ id: c.id, ad: c.kisaAd || c.unvan, tur: c.tur })),
    araclar: (araclar ?? []).map((a) => ({ id: a.id, plaka: a.plaka, tur: a.tur, durum: a.durum })),
    suruculer: (suruculer ?? []).map((s) => ({ id: s.id, ad: s.ad })),
  }), [cariler, araclar, suruculer])

  /** Belgelerde kısa ad değil, carinin tam ünvanı yazılır. */
  const belgeAdlari = useMemo(() => ({ ...adlar, cari: (id: string) => cariler?.find((x) => x.id === id)?.unvan ?? tr.kayit.yok }), [adlar, cariler])
  const kayitlar = useMemo(() => new Map((liste ?? []).map((s) => [s.id, s])), [liste])
  const etkinler = useMemo(() => (liste ?? []).filter((s) => !s.silindi).map(kayittanSefer), [liste])
  const gorunen = useMemo(() => (liste ?? []).filter((s) => s.silindi === silinenler).map(kayittanSefer), [liste, silinenler])
  const sayilar = durumSay(seferSuz(gorunen, sozluk, { ara }, false))
  const suzulmus = seferSuz(gorunen, sozluk, { ara, durum }, true)
  const sonSayfa = Math.max(1, Math.ceil(suzulmus.length / SAYFA_BOYU))
  const gecerliSayfa = Math.min(sayfa, sonSayfa)
  const satirlar = suzulmus.slice((gecerliSayfa - 1) * SAYFA_BOYU, gecerliSayfa * SAYFA_BOYU)
  const hepsi = Object.values(sayilar).reduce((a, b) => a + (b ?? 0), 0)
  const sekmeler: { anahtar: SeferDurumu | undefined; ad: string; adet: number }[] = [
    { anahtar: undefined, ad: tr.genel.tumu, adet: hepsi },
    ...durumSirasi.filter((d) => d !== 'iptal' || (sayilar.iptal ?? 0) > 0 || durum === 'iptal').map((d) => ({ anahtar: d, ad: tr.durum[d], adet: sayilar[d] ?? 0 })),
  ]
  const secili = seciliId ? kayitlar.get(seciliId) : undefined
  const silinenSayisi = (liste ?? []).length - etkinler.length

  // Bu ayın özeti (TL karşılığı): teslim edilenler ve net kâr.
  const bugun = veri.bugun()
  const ay = { bas: `${bugun.slice(0, 7)}-01`, bit: `${bugun.slice(0, 7)}-31` }
  const ayOzeti = panoOzeti(etkinler, ay)
  const say = (d: SeferDurumu[]) => etkinler.filter((s) => d.includes(s.durum)).length
  const ayTeslim = etkinler.filter((s) => ['teslim_edildi', 'fatura_bekliyor', 'kapandi'].includes(s.durum) && yuklemeTarihi(s).startsWith(bugun.slice(0, 7))).length

  // Seçili sefer listeden çıkarsa (silinenler görünümü değişti) panel kapanır.
  useEffect(() => {
    if (seciliId && liste && !kayitlar.has(seciliId)) setSeciliId(null)
  }, [seciliId, liste, kayitlar])
  // Sefer kapanınca plan penceresi de kapanır; başka sefer açılınca kendiliğinden açılmasın.
  useEffect(() => {
    if (!secili) setPlan(false)
  }, [secili])
  useEffect(() => {
    if (!secili) return
    const tus = (e: KeyboardEvent) => {
      // Belge ya da plan penceresi açıkken Esc yalnızca onu kapatır.
      if (e.key === 'Escape' && !kart && !belge && !plan) setSeciliId(null)
    }
    document.addEventListener('keydown', tus)
    return () => document.removeEventListener('keydown', tus)
  }, [secili, kart, belge, plan])

  /** Süzgeç değişince ayrıntı paneli kapanır: listede görünmeyen bir sefer açık kalmasın. */
  const suzgecDegisti = () => {
    setSayfa(1)
    setSeciliId(null)
  }
  const kaydet = async (g: SeferGirdi) => {
    const kayit = kart?.mod === 'duzenle' && kart.kayit ? await kaynak.guncelle(kart.kayit.id, g) : await kaynak.ekle(g)
    kartKapat()
    // Kaydedilen sefer listede görünsün diye süzgeçler sıfırlanır.
    setAra('')
    setDurum(undefined)
    setSilinenler(false)
    setSayfa(1)
    await yukle()
    setSeciliId(kayit.id)
    odakYoksaDon()
  }
  const kpi = (sinif: string, baslik: string, deger: string, alt: string, testId: string, simge: SimgeAdi) => (
    <div className={`card kpi kutu ${sinif}`} data-testid={testId}>
      <span className="ik"><Simge ad={simge} /></span>
      <div><div className={`l ${sinif}`}>{baslik}</div><div className={`v${deger.length > 9 ? ' kisa' : ''}`}>{liste ? deger : '—'}</div><div className="d">{alt}</div></div>
    </div>
  )
  const satir = (s: Sefer) => {
    const k = kayitlar.get(s.id)
    if (!k) return null
    const top = seferToplami(k)
    const d = durumBilgisi(s.durum)
    const sonTeslim = s.yukler.map((y) => y.teslimTarihi).sort().at(-1) ?? ''
    const oz = k.aracKaynak === 'ozmal'
    return (
      <tr key={s.id} className={s.id === seciliId ? 'acik-satir' : undefined} onClick={() => setSeciliId(s.id)}>
        <th scope="row">
          <button type="button" className="no" aria-label={t.detayAc(s.no)} aria-expanded={s.id === seciliId} onClick={(e) => { e.stopPropagation(); setSeciliId(s.id) }}>{s.no}</button>
          <small>{kisaTarih(yuklemeTarihi(s))} · {t.teslim} {kisaTarih(sonTeslim)}</small>
          <span className="st" style={{ borderLeftColor: d.renk }}>{d.ad}</span>
        </th>
        <td>
          <b>{seferGuzergahi(k)}</b><span className={`tg ${s.tur}`}>{tr.tur[s.tur]}</span>
          <small>{s.yukler.length > 1 ? t.yukVeMusteri(s.yukler.length, top.musteri) : s.yukler[0] ? adlar.cari(s.yukler[0].musteriId) : tr.kayit.yok}</small>
          <small className="dar-goster">{oz ? `${adlar.plaka(k.cekiciId)} · ${adlar.surucu(k.surucuId)}` : `${t.tedarikci} · ${k.tedPlaka}`}</small>
        </td>
        <td className="dar-gizle">
          <b>{oz ? adlar.plaka(k.cekiciId) : t.tedarikci}</b>
          <small>{oz ? (k.dorseId ? adlar.plaka(k.dorseId) : '') : `${adlar.cari(k.tedarikciId)} · ${k.tedPlaka}`}</small>
          <small>{oz ? adlar.surucu(k.surucuId) : k.tedSurucu || tr.kayit.yok}</small>
        </td>
        <td className="orta-gizle">{top.palet > 0 || top.kg > 0 ? t.paletKg(top.palet, olcuYaz(top.kg)) : tr.kayit.yok}</td>
        <td className="r">
          <b>{paraYaz(top.navlun, s.paraBirimi)}</b>
          <small className={top.kar < 0 ? 'neg' : 'pos'}>{paraYaz(top.kar, s.paraBirimi)}</small>
        </td>
      </tr>
    )
  }

  return (
    <>
      <h1 className="gizli">{t.baslik}</h1>
      <div className="k4 ikili">
        {kpi('mavi', t.kart.yolda, String(say(['yolda'])), t.kart.yoldaAlt, 'sefer-yolda', 'truck')}
        {kpi('altin', t.kart.hazirlik, String(say(['planlandi', 'yuklendi'])), t.kart.hazirlikAlt, 'sefer-hazirlik', 'box')}
        {kpi('yesil', t.kart.teslim, String(ayTeslim), t.kart.teslimAlt, 'sefer-teslim', 'check')}
        {kpi('altin', t.kart.kar, paraYaz(Math.round(ayOzeti.kar), 'TRY'), t.kart.karAlt, 'sefer-kar', 'wallet')}
      </div>

      <div className="card fbar">
        <label className="inp ara">
          <Simge ad="search" />
          <input type="search" value={ara} placeholder={t.ara} aria-label={t.ara} onChange={(e) => { setAra(e.target.value); suzgecDegisti() }} />
        </label>
        <div className="seg kaydir" role="tablist" aria-label={t.sutun.durum}>
          {sekmeler.map((s) => (
            <button key={s.anahtar ?? 'tumu'} role="tab" aria-selected={durum === s.anahtar} onClick={() => { setDurum(s.anahtar); suzgecDegisti() }}>{s.ad} · {s.adet}</button>
          ))}
        </div>
        <span className="sp" />
        <button className="btn" aria-pressed={silinenler} onClick={() => { setSilinenler(!silinenler); suzgecDegisti() }}>
          {tr.kayit.silinenler}{silinenSayisi > 0 && ` · ${silinenSayisi}`}
        </button>
        {yazabilir && (
          <button ref={yeniDugme} className="btn gold" onClick={() => kartAc('yeni')}><Simge ad="plus" />{t.yeni}</button>
        )}
      </div>

      {hata && <p className="form-hata" role="alert">{hata}</p>}
      <div className={secili ? 'sefer-duzen acik' : 'sefer-duzen'}>
        <div className="card sefer-liste">
          {suzulmus.length === 0 ? (
            <BosListe yukleniyor={liste === null} silinenler={silinenler} kayitVar={etkinler.length > 0} yazabilir={yazabilir} yazi={t} ekle={() => kartAc('yeni')} />
          ) : (
            <>
              <div className="tablo">
                <table className="sefer-tablo">
                  <thead>
                    <tr>
                      <th>{t.sutun.sefer}</th>
                      <th>{t.sutun.guzergah}</th>
                      <th className="dar-gizle">{t.sutun.aracSurucu}</th>
                      <th className="orta-gizle">{t.sutun.yuk}</th>
                      <th className="r">{t.sutun.navlunKar}</th>
                    </tr>
                  </thead>
                  <tbody>{satirlar.map(satir)}</tbody>
                </table>
              </div>
              <div className="foot">
                <span data-testid="alt-bilgi">{t.altBilgi(suzulmus.length, (gecerliSayfa - 1) * SAYFA_BOYU + 1, Math.min(gecerliSayfa * SAYFA_BOYU, suzulmus.length))}</span>
                <span className="pg">
                  <button aria-label={t.oncekiSayfa} disabled={gecerliSayfa <= 1} onClick={() => setSayfa(gecerliSayfa - 1)}>‹</button>
                  {sayfaNumaralari(gecerliSayfa, sonSayfa).map((n, i) =>
                    n === '…' ? <span key={`b${i}`}>…</span> : <button key={n} aria-current={n === gecerliSayfa ? 'page' : undefined} onClick={() => setSayfa(n)}>{n}</button>,
                  )}
                  <button aria-label={t.sonrakiSayfa} disabled={gecerliSayfa >= sonSayfa} onClick={() => setSayfa(gecerliSayfa + 1)}>›</button>
                </span>
              </div>
            </>
          )}
        </div>
        {secili && (
          <>
            <div className="sefer-perde" onClick={() => setSeciliId(null)} />
            <SeferDetay sefer={secili} adlar={adlar} yazabilir={yazabilir} mesgul={mesgul} kapat={() => setSeciliId(null)}
              duzenle={() => kartAc('duzenle', secili)} belgeAc={setBelge} planAc={() => setPlan(true)}
              durumDegistir={(yeni) => void yap(() => kaynak.durumDegistir(secili.id, yeni))}
              sil={() => { setSeciliId(null); void yap(() => kaynak.sil([secili.id])) }}
              geriAl={() => { setSeciliId(null); void yap(() => kaynak.geriAl([secili.id])) }} />
          </>
        )}
      </div>

      {secili && belge && <Evrak sefer={secili} ilk={belge} adlar={belgeAdlari} firma={firma} firmaKaydet={firmaKaydet} kapat={belgeKapat} />}

      {secili && plan && (
        <YuklemePlani sefer={secili} adlar={adlar} belgeAdlari={belgeAdlari} firma={firma} kapat={planKapat}
          sirala={yazabilir && !secili.silindi ? async (idler) => {
            // Başarısız olsa da liste yenilenir: başkası yük ekleyip çıkardıysa plan güncel yüklerle görünsün.
            try { await kaynak.bosaltmaSirala(secili.id, idler) } finally { await yukle() }
          } : undefined} />
      )}

      {kart && cariler && araclar && suruculer && (
        <SeferKarti key={`${kart.mod}-${kart.kayit?.id ?? 'yeni'}`} sefer={kart.kayit} bugun={bugun} cariler={cariler} araclar={araclar} suruculer={suruculer}
          kapatIstegi={kapatIstegi} kaydet={kaydet} kapat={kartKapat} />
      )}
    </>
  )
}
