import { useState } from 'react'
import { donemde, panoOzeti, panoyaGirer } from '../../alan/hesap'
import type { SeferTuru } from '../../alan/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { useKaynak, useVeri } from '../../veri/KaynakBaglami'
import { SeferTablosu, tarihYaz } from '../seferler/SeferSatiri'
import { donemSec, oncekiDonem, type DonemTuru } from './donem'
import { Gostergeler } from './Gostergeler'
import { UstBant } from './UstBant'
import { SeferAkisi } from './SeferAkisi'
import { haritaSeferleri, SeferHaritasi } from './SeferHaritasi'
import { CizgiGrafik } from './grafikler/CizgiGrafik'
import { HalkaGrafik } from './grafikler/HalkaGrafik'
import { SutunGrafik } from './grafikler/SutunGrafik'
import { YatayCubuk } from './grafikler/YatayCubuk'
import { aylikGelirGider, enCokMusteriler, enYogunGuzergahlar, giderDagilimi, type GiderTuru } from './grafikVerisi'

const turler: (SeferTuru | undefined)[] = [undefined, 'yurtici', 'yurtdisi', 'transit']
const giderRengi: Record<GiderTuru, string> = {
  yakit: 'var(--org)', surucu: 'var(--vio)', yol: 'var(--blu)', tedarikci: 'var(--grn)', diger: 'var(--red)',
}

/** 912.000 → '₺ 912 B', 1.250.000 → '₺ 1,25 Mn' */
export function kisaPara(n: number): string {
  if (n >= 999_500) return `₺ ${(n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${tr.pano.milyonKisa}`
  if (n >= 1e3) return `₺ ${Math.round(n / 1e3).toLocaleString('tr-TR')} ${tr.pano.binKisa}`
  return `₺ ${Math.round(n).toLocaleString('tr-TR')}`
}

export function AnaPano() {
  const kaynak = useKaynak()
  const bugun = kaynak.bugun()
  const [donemTuru, setDonemTuru] = useState<DonemTuru>('ay')
  const [tur, setTur] = useState<SeferTuru | undefined>()
  const [seciliSefer, setSeciliSefer] = useState<string | undefined>()

  const veri = useVeri(
    async (k) => ({
      seferler: (await k.seferler({ tur, sayfaBoyu: 0 })).satirlar,
      cariler: await k.cariler(),
      araclar: await k.araclar(),
      suruculer: await k.suruculer(),
      firma: await k.firma(),
    }),
    [tur],
  )

  const donem = donemSec(donemTuru, bugun)
  const filtre = (
    <div className="card fbar">
      <div className="inp">
        <small>{tr.donem.etiket}</small> {tarihYaz(donem.bas)} – {tarihYaz(donem.bit)}
      </div>
      <div className="seg" role="group" aria-label={tr.seferler.turEtiketi}>
        {turler.map((t) => (
          <button key={t ?? 'tumu'} aria-pressed={t === tur} onClick={() => setTur(t)}>{t ? tr.tur[t] : tr.genel.tumu}</button>
        ))}
      </div>
      <span className="sp" />
      <button className="btn gold" disabled title={tr.menu.yakinda}>
        <Simge ad="plus" />
        {tr.seferler.yeni}
      </button>
    </div>
  )

  if (veri.durum !== 'hazir') {
    return (
      <>
        <UstBant donemTuru={donemTuru} sec={setDonemTuru} bugun={bugun} />
        {filtre}
        <p className="bos">{veri.durum === 'hata' ? tr.genel.hata : tr.genel.yukleniyor}</p>
      </>
    )
  }

  const { seferler, cariler, araclar, suruculer, firma } = veri.veri
  const donemdekiler = seferler.filter((s) => panoyaGirer(s, donem))
  const ozet = panoOzeti(seferler, donem)
  const onceki = panoOzeti(seferler, oncekiDonem(donemTuru, bugun))
  const giderler = giderDagilimi(donemdekiler)
  const donemSeferleri = seferler.filter((s) => donemde(s, donem))
  const guncel = donemSeferleri.slice(0, 4)
  const yil = Number(bugun.slice(0, 4))
  const aylik = aylikGelirGider(seferler, yil)
  // Açık seferler dönemden bağımsızdır: önce yoldakiler, sonra yüklenenler, sonra planlananlar.
  const sira = { yolda: 0, yuklendi: 1, planlandi: 2 } as Record<string, number>
  const acik = seferler.filter((s) => s.durum in sira).sort((a, b) => sira[a.durum] - sira[b.durum])
  const haritadakiler = haritaSeferleri(acik, bugun, (s) =>
    s.arac.kaynak === 'ozmal'
      ? { arac: araclar.find((a) => a.id === (s.arac as { cekiciId: string }).cekiciId)?.plaka ?? '', surucu: suruculer.find((x) => x.id === (s.arac as { surucuId: string }).surucuId)?.ad ?? '' }
      : { arac: s.arac.plaka, surucu: s.arac.surucuAdi })
  const seciliId = haritadakiler.some((x) => x.sefer.id === seciliSefer) ? seciliSefer : haritadakiler[0]?.sefer.id
  const musait = araclar.filter((a) => a.tur === 'cekici' && a.durum === 'musait').length

  return (
    <>
      <h1 className="gizli">{tr.menu.pano}</h1>
      <UstBant
        donemTuru={donemTuru}
        sec={setDonemTuru}
        bugun={bugun}
        ozet={{ kullanici: firma.kullanici, sefer: donemSeferleri.length, yolda: seferler.filter((s) => s.durum === 'yolda').length }}
      />
      {filtre}
      {seferler.length === 0 && !tur && (
        <div className="card karsilama">
          <b>{tr.pano.bosBaslik}</b>
          <span>{tr.pano.bosAciklama}</span>
        </div>
      )}
      <h2 className="h"><i />{tr.pano.gostergeler}</h2>
      <Gostergeler ozet={ozet} onceki={onceki} aylik={aylik} />
      <div className="harita-satiri">
        <SeferHaritasi seferler={haritadakiler} seciliId={seciliId} musait={musait} />
        <SeferAkisi seferler={haritadakiler.slice(0, 6)} seciliId={seciliId} sec={setSeciliSefer} bugun={bugun} />
      </div>
      <h2 className="h"><i />{tr.pano.performans}</h2>
      <div className="c4">
        <section className="card ch" data-testid="grafik">
          <h3>
            {tr.pano.gelirGider}
            <small>
              <span style={{ color: 'var(--g)' }}>●</span> {tr.pano.gelirKisa} <span style={{ color: 'var(--red)' }}>●</span> {tr.pano.giderKisa} · {tr.pano.milyonTl} · {bugun.slice(0, 4)}
            </small>
          </h3>
          <div className="alan"><CizgiGrafik veri={aylik} /></div>
        </section>
        <section className="card ch" data-testid="grafik">
          <h3>{tr.pano.guzergahlar}<small>{tr.pano.sefer}</small></h3>
          <div className="alan"><SutunGrafik veri={enYogunGuzergahlar(donemdekiler, 5)} /></div>
        </section>
        <section className="card ch" data-testid="grafik">
          <h3>{tr.pano.giderDagilimi}</h3>
          <div className="alan">
            <HalkaGrafik
              dilimler={giderler.map((g) => ({ ad: g.tur === 'tedarikci' ? tr.pano.tedarikciNavlunu : tr.masraf[g.tur], yuzde: g.yuzde, renk: giderRengi[g.tur] }))}
              orta={kisaPara(ozet.gider)}
              altYazi={tr.pano.giderKisa.toLocaleLowerCase('tr')}
            />
          </div>
        </section>
        <section className="card ch" data-testid="grafik">
          <h3>{tr.pano.musteriler}<small>{tr.pano.gelirKisa.toLocaleLowerCase('tr')}</small></h3>
          <div className="alan"><YatayCubuk veri={enCokMusteriler(donemdekiler, cariler, 5)} yaz={kisaPara} /></div>
        </section>
      </div>
      <h2 className="h"><i />{tr.pano.guncelSeferler}</h2>
      <div className="card" style={{ overflow: 'hidden' }} data-testid="guncel-seferler">
        <SeferTablosu seferler={guncel} sozluk={{ cariler, araclar, suruculer }} bosYazi={tr.genel.veriYok} />
      </div>
    </>
  )
}
