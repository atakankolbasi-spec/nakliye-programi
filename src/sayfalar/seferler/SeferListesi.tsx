import { useState } from 'react'
import type { SeferDurumu } from '../../alan/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { useVeri } from '../../veri/KaynakBaglami'
import { durumSirasi } from './durum'
import { SeferTablosu } from './SeferSatiri'

const SAYFA_BOYU = 8

/** 1 … 4 5 6 … 11 biçiminde sayfa numaraları. */
function sayfaNumaralari(sayfa: number, son: number): (number | '…')[] {
  const goster = new Set([1, son, sayfa - 1, sayfa, sayfa + 1].filter((n) => n >= 1 && n <= son))
  const sirali = [...goster].sort((a, b) => a - b)
  return sirali.flatMap((n, i) => (i > 0 && n - sirali[i - 1] > 1 ? ['…' as const, n] : [n]))
}

export function SeferListesi() {
  const [ara, setAra] = useState('')
  const [durum, setDurum] = useState<SeferDurumu | undefined>()
  const [sayfa, setSayfa] = useState(1)

  const sozluk = useVeri(async (k) => ({ cariler: await k.cariler(), araclar: await k.araclar(), suruculer: await k.suruculer() }), [])
  const liste = useVeri(
    async (k) => ({ sayfa: await k.seferler({ ara, durum, sayfa, sayfaBoyu: SAYFA_BOYU }), sayilar: await k.durumSayilari({ ara }) }),
    [ara, durum, sayfa],
  )

  const sayilar = liste.durum === 'hazir' ? liste.veri.sayilar : {}
  const hepsi = Object.values(sayilar).reduce((a, b) => a + (b ?? 0), 0)
  const sekmeler: { anahtar: SeferDurumu | undefined; ad: string; adet: number }[] = [
    { anahtar: undefined, ad: tr.genel.tumu, adet: hepsi },
    ...durumSirasi.filter((d) => d !== 'iptal' || (sayilar.iptal ?? 0) > 0 || durum === 'iptal').map((d) => ({ anahtar: d, ad: tr.durum[d], adet: sayilar[d] ?? 0 })),
  ]
  const toplam = liste.durum === 'hazir' ? liste.veri.sayfa.toplam : 0
  const sonSayfa = Math.max(1, Math.ceil(toplam / SAYFA_BOYU))

  return (
    <>
      <h1 className="gizli">{tr.seferler.baslik}</h1>
      <div className="card fbar">
        <label className="inp" style={{ width: 290 }}>
          <Simge ad="search" />
          <input
            type="search"
            value={ara}
            placeholder={tr.seferler.ara}
            aria-label={tr.seferler.ara}
            onChange={(e) => {
              setAra(e.target.value)
              setSayfa(1)
            }}
          />
        </label>
        <div className="seg" role="tablist" aria-label={tr.seferler.sutun.durum}>
          {sekmeler.map((s) => (
            <button
              key={s.anahtar ?? 'tumu'}
              role="tab"
              aria-selected={durum === s.anahtar}
              onClick={() => {
                setDurum(s.anahtar)
                setSayfa(1)
              }}
            >
              {s.ad} · {s.adet}
            </button>
          ))}
        </div>
      </div>
      <div className="card" style={{ overflow: 'hidden' }}>
        {liste.durum === 'hata' || sozluk.durum === 'hata' ? (
          <p className="bos">{tr.genel.hata}</p>
        ) : liste.durum !== 'hazir' || sozluk.durum !== 'hazir' ? (
          <p className="bos">{tr.genel.yukleniyor}</p>
        ) : (
          <>
            <SeferTablosu seferler={liste.veri.sayfa.satirlar} sozluk={sozluk.veri} bosYazi={tr.seferler.bulunamadi} />
            {toplam > 0 && (
              <div className="foot">
                <span data-testid="alt-bilgi">
                  {tr.seferler.altBilgi(toplam, (sayfa - 1) * SAYFA_BOYU + 1, Math.min(sayfa * SAYFA_BOYU, toplam))}
                </span>
                <span className="pg">
                  <button aria-label={tr.seferler.oncekiSayfa} disabled={sayfa <= 1} onClick={() => setSayfa(sayfa - 1)}>‹</button>
                  {sayfaNumaralari(sayfa, sonSayfa).map((n, i) =>
                    n === '…' ? (
                      <span key={`b${i}`}>…</span>
                    ) : (
                      <button key={n} aria-current={n === sayfa ? 'page' : undefined} onClick={() => setSayfa(n)}>{n}</button>
                    ),
                  )}
                  <button aria-label={tr.seferler.sonrakiSayfa} disabled={sayfa >= sonSayfa} onClick={() => setSayfa(sayfa + 1)}>›</button>
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
