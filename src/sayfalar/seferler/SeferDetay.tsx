import { useEffect, useRef, useState } from 'react'
import { paraYaz } from '../../alan/hesap'
import type { SeferDurumu } from '../../alan/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { DURUM_SIRASI, SEFER_SINIRI, olcuYaz, seferToplami } from '../../sefer/kural'
import type { SeferKaydi } from '../../sefer/tipler'
import type { BelgeTuru } from './belge/Evrak'
import { durumBilgisi } from './durum'
import { tarihYaz } from './SeferSatiri'

const d = tr.seferler.detay
export interface Adlar {
  cari(id: string): string
  plaka(id: string): string
  surucu(id: string): string
}
export const seferGuzergahi = (s: SeferKaydi): string => {
  const ilk = s.yukler[0]
  const son = s.yukler[s.yukler.length - 1]
  return ilk && son ? `${ilk.yuklemeYeri} → ${son.teslimYeri}` : tr.kayit.yok
}

/** Seçilen seferin ayrıntısı: araç, içindeki yükler, masraflar, net kâr ve işlemler. */
export function SeferDetay({ sefer: s, adlar, yazabilir, mesgul, duzenle, durumDegistir, sil, geriAl, belgeAc, planAc, kapat }: {
  sefer: SeferKaydi
  adlar: Adlar
  yazabilir: boolean
  mesgul: boolean
  duzenle(): void
  durumDegistir(durum: SeferDurumu): void
  sil(): void
  geriAl(): void
  belgeAc(tur: BelgeTuru): void
  planAc(): void
  kapat(): void
}) {
  const [silOnay, setSilOnay] = useState(false)
  const kapatDugme = useRef<HTMLButtonElement>(null)
  const t = seferToplami(s)
  const durum = durumBilgisi(s.durum)
  const pb = s.paraBirimi
  useEffect(() => {
    setSilOnay(false)
    kapatDugme.current?.focus({ preventScroll: true })
  }, [s.id])
  const satir = (ad: string, deger: string) => <div className="bs"><span>{ad}</span><b>{deger}</b></div>
  const masraflar: [string, number][] = [
    [tr.seferler.form.yakit, s.masraf.yakit], [tr.seferler.form.yol, s.masraf.yol], [tr.seferler.form.surucuMasraf, s.masraf.surucu], [tr.seferler.form.diger, s.masraf.diger],
  ]
  return (
    <aside className="card sefer-detay" aria-label={`${s.no} ${tr.seferler.form.gor}`} data-testid="sefer-detay">
      <div className="sd-ust">
        <h2>{s.no}</h2>
        <span className="st" style={{ borderLeftColor: durum.renk }}>{durum.ad}</span>
        <span className={`tg ${s.tur}`}>{tr.tur[s.tur]}</span>
        <button ref={kapatDugme} type="button" className="btn kare" aria-label={d.kapat} onClick={kapat}><Simge ad="x" /></button>
      </div>
      {s.silindi && <p className="bilgi">{d.silindi}</p>}
      {satir(d.guzergah, seferGuzergahi(s))}
      {s.aracKaynak === 'ozmal' ? (
        <>
          {satir(d.arac, [adlar.plaka(s.cekiciId), s.dorseId && adlar.plaka(s.dorseId)].filter(Boolean).join(' / '))}
          {satir(d.surucu, adlar.surucu(s.surucuId))}
        </>
      ) : (
        <>
          {satir(d.tedarikci, adlar.cari(s.tedarikciId))}
          {satir(d.arac, s.tedPlaka)}
          {satir(d.surucu, s.tedSurucu || tr.kayit.yok)}
        </>
      )}
      <div className="bs"><span>{d.doluluk}</span><b className={t.palet > SEFER_SINIRI.dorsePalet || t.ldm > SEFER_SINIRI.dorseLdm ? 'neg' : ''}>{d.dolulukYazi(t.palet, olcuYaz(t.ldm, 2))}</b></div>
      {s.km !== null && satir(d.km, `${olcuYaz(s.km)} km`)}
      {s.not && satir(d.not, s.not)}

      <h3>{d.yukler} · {s.yukler.length}</h3>
      {s.yukler.map((y, i) => (
        <div key={y.id} className="yk" style={{ ['--r' as string]: `var(--yr${i % 6})` }}>
          <div className="u"><b>{adlar.cari(y.musteriId)}</b><em>{paraYaz(y.navlun, pb)}</em></div>
          <div className="a">{y.yuklemeYeri} → {y.teslimYeri} · {tarihYaz(y.yuklemeTarihi)} – {tarihYaz(y.teslimTarihi)}</div>
          {(y.palet > 0 || y.kg > 0 || y.m3 > 0 || y.ldm > 0) && (
            <div className="o">
              {y.palet > 0 && <span>{d.palet(y.palet)}</span>}
              {y.kg > 0 && <span>{d.kg(olcuYaz(y.kg))}</span>}
              {y.m3 > 0 && <span>{d.m3(olcuYaz(y.m3, 2))}</span>}
              {y.ldm > 0 && <span>{d.ldm(olcuYaz(y.ldm, 2))}</span>}
            </div>
          )}
          {(y.malCinsi || y.alici) && <div className="a">{[y.malCinsi, y.alici].filter(Boolean).join(' · ')}</div>}
        </div>
      ))}

      <h3>{d.masraflar}</h3>
      {masraflar.filter(([, tutar]) => tutar > 0).map(([ad, tutar]) => <div key={ad} className="bs"><span>{ad}</span><b>{paraYaz(tutar, pb)}</b></div>)}
      {s.aracKaynak === 'tedarikci' && satir(d.alis, paraYaz(s.alisNavlunu, pb))}
      {t.masraf === 0 && <div className="bs"><span>{tr.kayit.yok}</span><b>{paraYaz(0, pb)}</b></div>}
      {satir(d.toplamNavlun, paraYaz(t.navlun, pb))}
      <div className="kz" data-testid="net-kar"><span>{d.netKar}</span><b className={t.kar < 0 ? 'neg' : 'altin'}>{paraYaz(t.kar, pb)}</b></div>

      <div className="hz">
        <button type="button" className="btn" onClick={() => belgeAc('ladelist')}>{d.ladelist}</button>
        <button type="button" className="btn" onClick={() => belgeAc('cmr')}>{d.cmr(s.yukler.length)}</button>
        <button type="button" className="btn" onClick={planAc}>{d.plan}</button>
      </div>

      {yazabilir && !s.silindi && (
        <>
          <div className="girdi sd-durum">
            <label htmlFor="sd-durum">{d.durumDegistir}</label>
            <select id="sd-durum" value={s.durum} disabled={mesgul} onChange={(e) => durumDegistir(e.target.value as SeferDurumu)}>
              {DURUM_SIRASI.map((x) => <option key={x} value={x}>{tr.durum[x]}</option>)}
            </select>
          </div>
          <div className="hz">
            {silOnay ? (
              <>
                <button type="button" className="btn kirmizi" disabled={mesgul} onClick={sil}>{tr.kayit.silOnay}</button>
                <button type="button" className="btn" onClick={() => setSilOnay(false)}>{tr.genel.vazgec}</button>
              </>
            ) : (
              <>
                <button type="button" className="btn gold" onClick={duzenle}><Simge ad="edit" />{d.duzenle}</button>
                <button type="button" className="btn" onClick={() => setSilOnay(true)}><Simge ad="trash" />{d.sil}</button>
              </>
            )}
          </div>
        </>
      )}
      {yazabilir && s.silindi && (
        <div className="hz"><button type="button" className="btn gold" disabled={mesgul} onClick={geriAl}><Simge ad="undo" />{d.geriAl}</button></div>
      )}
    </aside>
  )
}
