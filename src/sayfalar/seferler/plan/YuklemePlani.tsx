import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Simge } from '../../../kabuk/Simge'
import { tr } from '../../../metin/tr'
import { hataMetni } from '../../../oturum/hataMetni'
import { seferBelgesi, type BelgeAdlari, type BelgeFirmasi } from '../../../sefer/belge'
import { olcuYaz } from '../../../sefer/kural'
import { DORSE, siraDegistir, yuklemePlani, type PlanYuku, type YuklemePlani as Plan } from '../../../sefer/plan'
import type { SeferKaydi } from '../../../sefer/tipler'
import { firmaSatiri } from '../belge/Ladelist'
import { tarihYaz } from '../SeferSatiri'

const p = tr.seferler.plan
const b = tr.seferler.belge
const renk = (y: PlanYuku): CSSProperties => ({ ['--r' as string]: `var(--yr${y.renk % 6})` })
const m = (n: number) => olcuYaz(n, 2)

/** Dorsenin üstten görünümü: 33 palet yeri, önden (solda) arka kapıya (sağda). */
function Izgara({ plan }: { plan: Plan }) {
  return (
    <div className="plan-izgara" role="img" aria-label={p.izgaraOzet(Math.min(plan.toplam.yer, DORSE.palet), DORSE.palet)} data-testid="plan-izgara">
      {plan.yerler.map((y, i) => (
        <i key={i} className={y ? undefined : 'bosyer'} style={y ? renk(y) : undefined} data-yer={i + 1} data-sira={y?.sira ?? ''}>
          <small>{String(i + 1).padStart(2, '0')}</small>{y && <b>{y.sira}</b>}
        </i>
      ))}
    </div>
  )
}

/** Dorsenin yandan görünümü: her yük tuttuğu uzunluk kadar yer kaplar. */
function Yandan({ plan, ad }: { plan: Plan; ad(y: PlanYuku): string }) {
  const X = 90
  const GEN = 594
  // Sığmayan plan da çizilebilsin diye ölçek, dolu uzunluk dorseyi aşarsa ona göre küçülür.
  const olcek = GEN / Math.max(DORSE.ldm, plan.toplam.uzunluk)
  let x = X
  const kutular = plan.ondenArkaya.filter((y) => y.uzunluk > 0).map((y) => {
    const gen = y.uzunluk * olcek
    const kutu = { y, x, gen }
    x += gen
    return kutu
  })
  const bos = X + GEN - x
  return (
    <svg className="plan-yandan" viewBox="0 0 700 172" role="img" aria-label={p.yandan} data-testid="plan-yandan">
      <path d="M8 128V62q0-10 10-10h40q8 0 10 8l4 20v48z" fill="#1d2024" stroke="#8a8f98" strokeWidth="2" /><path d="M16 60h34l6 22H16z" fill="#2b3038" stroke="#8a8f98" />
      <rect x="8" y="122" width="150" height="10" rx="2" fill="#2a2d33" stroke="#8a8f98" />
      <rect x="84" y="14" width="606" height="100" rx="5" fill="#131518" stroke="#8a8f98" strokeWidth="2.5" />
      {kutular.map(({ y, x: kx, gen }) => (
        <g key={y.yuk.id} style={renk(y)} data-sira={y.sira}>
          <rect x={kx + 1.5} y="24" width={Math.max(gen - 3, 1)} height="84" rx="3" className="blok" />
          {/* Müşteri adı yalnızca kutuya sığıyorsa yazılır (büyük harfte harf başına yaklaşık 10,5 birim). */}
          {ad(y).length * 10.5 + 12 < gen && <text x={kx + gen / 2} y="46" className="ad">{ad(y)}</text>}
          {gen > 34 && <text x={kx + gen / 2} y="74" className="no">{y.sira}</text>}
          {gen > 70 && <text x={kx + gen / 2} y="98" className="uz">{m(y.uzunluk)} m</text>}
        </g>
      ))}
      {bos > 6 && (
        <>
          <rect x={x + 1.5} y="24" width={bos - 3} height="84" rx="3" fill="none" stroke="#5b616b" strokeWidth="2" strokeDasharray="7 6" />
          {bos > 50 && <text x={x + bos / 2} y="72" className="bosyazi">{p.bos}</text>}
        </>
      )}
      <rect x="84" y="114" width="606" height="9" fill="#2a2d33" stroke="#8a8f98" /><path d="M690 14v109" stroke="#e3c08a" strokeWidth="5" />
      <path d="M250 123v24M262 123v24M244 147h24" stroke="#8a8f98" strokeWidth="3" />
      <g fill="#0b0c0e" stroke="#c9a36a" strokeWidth="3">{[40, 126, 520, 564, 608].map((cx) => <circle key={cx} cx={cx} cy="142" r="17" />)}</g>
      <g fill="#8a8f98">{[40, 126, 520, 564, 608].map((cx) => <circle key={cx} cx={cx} cy="142" r="6" />)}</g>
      <path d="M0 161h700" stroke="#3a3e45" strokeWidth="2" />
    </svg>
  )
}

/**
 * Seferin yükleme planı: dorsede hangi yük nerede duracak, hangi sırayla inecek, sığıyor mu.
 * Yazdırırken yalnızca beyaz kâğıt (yatay A4) basılır.
 */
export function YuklemePlani({ sefer, adlar, belgeAdlari, firma, sirala, kapat }: {
  sefer: SeferKaydi
  /** Ekranda kısa adlar. */
  adlar: BelgeAdlari
  /** Kâğıtta tam ünvanlar. */
  belgeAdlari: BelgeAdlari
  firma: BelgeFirmasi
  /** Yalnızca yazma yetkisi olan için ve silinmemiş seferde verilir: yeni boşaltma sırasını kaydeder. */
  sirala?(yukIdler: string[]): Promise<void>
  kapat(): void
}) {
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState('')
  const kapatDugme = useRef<HTMLButtonElement>(null)
  const plan = yuklemePlani(sefer)
  const belge = seferBelgesi(sefer, belgeAdlari, b.paletAdi)
  const n = plan.sirali.length

  useEffect(() => {
    const stil = document.createElement('style')
    // Çok yüklü seferde tablo ikinci sayfaya geçebilir; kenar boşluğu sayfada verilir ki her sayfada olsun.
    stil.textContent = '@page{size:A4 landscape;margin:9mm 10mm}'
    document.head.appendChild(stil)
    document.body.classList.add('evrak-acik')
    kapatDugme.current?.focus()
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') kapat()
    }
    window.addEventListener('keydown', tus)
    return () => {
      stil.remove()
      document.body.classList.remove('evrak-acik')
      window.removeEventListener('keydown', tus)
    }
  }, [kapat])

  const tasi = async (id: string, yon: -1 | 1) => {
    if (!sirala || mesgul) return
    const simdiki = plan.sirali.map((y) => y.yuk.id)
    const yeni = siraDegistir(simdiki, id, yon)
    if (yeni === simdiki) return
    setMesgul(true)
    setHata('')
    try {
      await sirala(yeni)
    } catch (h) {
      setHata(hataMetni(h))
    } finally {
      setMesgul(false)
    }
  }
  const konum = (y: PlanYuku) => (n === 1 ? p.tek : y.sira === 1 ? p.ilk : y.sira === n ? p.son : p.orta)
  const kisaAd = (y: PlanYuku) => adlar.cari(y.yuk.musteriId)
  const olculer = (y: PlanYuku) => [y.yuk.palet > 0 && p.palet(y.yuk.palet), y.yuk.kg > 0 && `${olcuYaz(y.yuk.kg)} kg`, y.uzunluk > 0 && `${m(y.uzunluk)} m`].filter(Boolean) as string[]
  const kontroller: { ad: string; uygun: boolean; alt: string; deger: string; sinir: string; test: string }[] = [
    { ad: p.paletYeri, uygun: plan.uygun.palet, alt: plan.uygun.palet ? p.yerBos(plan.bos.palet) : p.paletSigmaz(-plan.bos.palet), deger: String(plan.toplam.yer), sinir: String(DORSE.palet), test: 'palet' },
    { ad: p.uzunluk, uygun: plan.uygun.uzunluk, alt: plan.uygun.uzunluk ? p.metreBos(m(plan.bos.uzunluk)) : p.metreSigmaz(m(-plan.bos.uzunluk)), deger: m(plan.toplam.uzunluk), sinir: `${m(DORSE.ldm)} m`, test: 'uzunluk' },
    { ad: p.agirlik, uygun: plan.uygun.kg, alt: plan.uygun.kg ? p.kgPay(olcuYaz(plan.bos.kg)) : p.kgFazla(olcuYaz(-plan.bos.kg)), deger: olcuYaz(plan.toplam.kg), sinir: `${olcuYaz(DORSE.kg)} kg`, test: 'agirlik' },
  ]
  const doluYuzde = Math.min(100, (plan.toplam.uzunluk / DORSE.ldm) * 100)
  const serit = plan.ondenArkaya.filter((y) => y.uzunluk > 0)
  const seritToplam = Math.max(plan.toplam.uzunluk, 0.01)
  const dorse = belge.dorse || belge.cekici
  const durum = (uygun: boolean, evet: string, hayir: string, test?: string) => <span className={uygun ? 'plan-durum' : 'plan-durum kotu'} data-testid={test}><i />{uygun ? evet : hayir}</span>

  return createPortal(
    <div className="evrak plan" role="dialog" aria-modal="true" aria-label={p.pencere(sefer.no)}>
      <div className="evrak-arac">
        <div className="plan-baslik"><h2>{p.baslik}</h2><p>{[sefer.no, belge.guzergah, dorse && `${belge.dorse ? p.dorse : p.arac} ${dorse}`].filter(Boolean).join(' · ')}</p></div>
        <span className="bosluk" />
        <button type="button" className="btn gold" onClick={() => window.print()}><Simge ad="yazdir" />{b.yazdir}</button>
        <button ref={kapatDugme} type="button" className="btn kare" aria-label={p.kapat} onClick={kapat}><Simge ad="x" /></button>
      </div>
      <div className="evrak-govde plan-ekran">
        <div className="plan-duzen">
          <div className="plan-sol">
            <section className="card plan-kart">
              <div className="plan-ph"><h3>{p.ustten}</h3>{durum(plan.uygun.palet && plan.uygun.uzunluk, p.sigiyor, p.sigmiyor, 'plan-sigar')}</div>
              <div className="plan-yon"><span>◀ {p.on}</span><span>{m(DORSE.ldm)} m × 2,45 m</span><span>{p.arka} ▶</span></div>
              <div className="plan-dorse"><Izgara plan={plan} /></div>
              <div className="plan-cetvel">
                <div className="c"><div style={{ width: `${doluYuzde}%` }}>{serit.map((y) => <i key={y.yuk.id} style={{ ...renk(y), flexGrow: y.uzunluk / seritToplam }} />)}</div></div>
                {/* Dorse boşa yakınken dolu yazısı çizginin sağına yazılır, baş yazısı yazılmaz; yoksa kenardan taşar. */}
                <span className="a" data-testid="plan-bas">{doluYuzde < 25 ? '' : '0 m'}</span>
                <span className={`d${doluYuzde < 25 ? ' sag' : ''}${plan.uygun.uzunluk ? '' : ' neg'}`} style={{ left: `${doluYuzde}%` }} data-testid="plan-dolu">{doluYuzde > 80 ? p.doluSinir(m(plan.toplam.uzunluk), m(DORSE.ldm)) : p.dolu(m(plan.toplam.uzunluk))}</span>
                {/* Dorse dolmaya yakınken uç yazısı dolu yazısıyla üst üste binmesin diye yazılmaz; sınır Kontrol kutusunda da yazar. */}
                <span className="z" data-testid="plan-uc">{doluYuzde > 80 ? '' : `${m(DORSE.ldm)} m`}</span>
              </div>
              <ul className="plan-gos">
                {plan.sirali.map((y) => <li key={y.yuk.id} style={renk(y)}><i />{y.sira} · {kisaAd(y)}{y.yuk.palet > 0 ? ` · ${p.palet(y.yuk.palet)}` : y.uzunluk > 0 ? ` · ${m(y.uzunluk)} m` : ''}</li>)}
                {plan.bos.palet > 0 && <li><i className="bosyer" />{p.bosYer(plan.bos.palet)}</li>}
              </ul>
              <h4>{p.yandan}</h4>
              <Yandan plan={plan} ad={kisaAd} />
            </section>
            <div className="plan-dort">
              <div className="card plan-kutu" data-testid="plan-palet"><Simge ad="box" /><div><b>{plan.toplam.yer} / {DORSE.palet}</b><span>{p.paletYeri}</span><small className={plan.uygun.palet ? undefined : 'neg'}>{kontroller[0].alt}</small></div></div>
              <div className="card plan-kutu" data-testid="plan-uzunluk"><Simge ad="truck" /><div><b className="altin">{m(plan.toplam.uzunluk)} m</b><span>{p.doluUzunluk}</span><small className={plan.uygun.uzunluk ? undefined : 'neg'}>{kontroller[1].alt}</small></div></div>
              <div className="card plan-kutu" data-testid="plan-kg"><Simge ad="tarti" /><div><b>{olcuYaz(plan.toplam.kg)} kg</b><span>{p.yukAgirligi}</span></div></div>
              <div className="card plan-kutu" data-testid="plan-m3"><Simge ad="chart" /><div><b>{m(plan.toplam.m3)} m³</b><span>{p.hacim}</span></div></div>
            </div>
          </div>
          <div className="plan-sag">
            <section className="card plan-kart">
              <div className="plan-ph"><h3>{p.bosaltma}</h3><span className="plan-rozet">{p.yukSayisi(n)}</span></div>
              {hata && <p className="form-hata" role="alert">{hata}</p>}
              <ol className="plan-sira" data-testid="plan-sira">
                {plan.sirali.map((y) => (
                  <li key={y.yuk.id} style={renk(y)}>
                    <span className="s">{y.sira}</span>
                    <div className="m">
                      <b>{kisaAd(y)}</b>
                      <div className="a">{y.yuk.yuklemeYeri} → {y.yuk.teslimYeri}</div>
                      <div className="o">{olculer(y).length > 0 ? olculer(y).map((x) => <span key={x}>{x}</span>) : <span className="yok">{p.olcuYok}</span>}</div>
                      <span className={y.sira === 1 && n > 1 ? 'plan-durum' : 'plan-rozet'}>{y.sira === 1 && n > 1 && <i />}{konum(y)}</span>
                    </div>
                    {sirala && n > 1 && (
                      <div className="ok">
                        <button type="button" aria-label={p.oneAl(kisaAd(y))} disabled={mesgul || y.sira === 1} onClick={() => void tasi(y.yuk.id, -1)}>▲</button>
                        <button type="button" aria-label={p.sonaAl(kisaAd(y))} disabled={mesgul || y.sira === n} onClick={() => void tasi(y.yuk.id, 1)}>▼</button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
              {sirala && n > 1 && <p className="plan-ipucu">{p.ipucu}</p>}
            </section>
            <section className="card plan-kart">
              <div className="plan-ph"><h3>{p.kontrol}</h3>{durum(plan.uygun.hepsi, p.uygun, p.uygunDegil, 'plan-uygun')}</div>
              <ul className="plan-kontrol">
                {kontroller.map((k) => (
                  <li key={k.test} className={k.uygun ? undefined : 'kotu'} data-testid={`kontrol-${k.test}`}>
                    <i>{k.uygun ? '✓' : '!'}</i><div><b>{k.ad}</b><span>{k.alt}</span></div><em>{k.deger} <small>/ {k.sinir}</small></em>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>

      <div className="plan-kagit-sar">
        <section className="kagit yatay plan-kagit" data-testid="plan-kagit" aria-label={`${p.baslik} ${sefer.no}`}>
          <div className="bas">
            <div className="f"><b>{firma.ad}</b><span>{firmaSatiri(firma)}</span></div>
            <div className="b"><b>{p.baslik}</b><span>{sefer.no}</span></div>
          </div>
          <div className="kutular">
            {([[b.seferNo, sefer.no], [b.yuklemeTarihi, tarihYaz(belge.tarih)], [b.cekici, belge.cekici], [b.dorse, belge.dorse], [b.surucu, belge.surucu], [b.guzergah, belge.guzergah], [b.seferTuru, tr.tur[sefer.tur]]] as const)
              .map(([ad, deger]) => <div key={ad}><span className="et">{ad}</span><b>{deger || b.bos}</b></div>)}
          </div>
          <div className="plan-yon"><span>◀ {p.on}</span><span>{m(DORSE.ldm)} m × 2,45 m · {p.kagitAciklama}</span><span>{p.arka} ▶</span></div>
          <Izgara plan={plan} />
          <table>
            <thead>
              <tr>
                <th className="dar">{p.inis}</th><th>{p.musteri}</th><th>{b.yuklemeYeri}</th><th>{b.teslimYeri}</th><th>{b.malCinsi}</th>
                <th className="r">{b.palet}</th><th className="r">{b.kg}</th><th className="r">{b.m3}</th><th className="r">{p.uzunlukM}</th>
              </tr>
            </thead>
            <tbody>
              {plan.sirali.map((y) => (
                <tr key={y.yuk.id}>
                  <td>{y.sira}</td><td>{belgeAdlari.cari(y.yuk.musteriId)}</td><td>{y.yuk.yuklemeYeri}</td><td>{y.yuk.teslimYeri}</td><td>{y.yuk.malCinsi}</td>
                  <td className="r">{y.yuk.palet > 0 ? y.yuk.palet : ''}</td><td className="r">{y.yuk.kg > 0 ? olcuYaz(y.yuk.kg) : ''}</td><td className="r">{y.yuk.m3 > 0 ? m(y.yuk.m3) : ''}</td><td className="r">{y.uzunluk > 0 ? m(y.uzunluk) : ''}</td>
                </tr>
              ))}
              <tr className="toplam" data-testid="plan-kagit-toplam">
                <td colSpan={5}>{p.kagitToplam(n)} · {p.yerOzet(plan.toplam.yer, DORSE.palet)} — {plan.uygun.hepsi ? p.uygun : kontroller.filter((k) => !k.uygun).map((k) => `${k.ad}: ${k.alt}`).join(' · ')}</td>
                <td className="r">{plan.toplam.palet}</td><td className="r">{olcuYaz(plan.toplam.kg)}</td><td className="r">{m(plan.toplam.m3)}</td><td className="r">{m(plan.toplam.uzunluk)} / {m(DORSE.ldm)}</td>
              </tr>
            </tbody>
          </table>
          <div className="not"><span className="et">{b.notlar}</span>{sefer.not}</div>
          <div className="alt"><span>{[firma.ad, sefer.no, p.baslik].join(' · ')}</span></div>
        </section>
      </div>
    </div>,
    document.body,
  )
}
