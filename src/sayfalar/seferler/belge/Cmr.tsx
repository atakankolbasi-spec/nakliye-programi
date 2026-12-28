import type { ReactNode } from 'react'
import { paraYaz } from '../../../alan/hesap'
import { tr } from '../../../metin/tr'
import type { BelgeFirmasi, BelgeYuku, SeferBelgesi } from '../../../sefer/belge'
import { olcuYaz } from '../../../sefer/kural'
import type { SeferKaydi } from '../../../sefer/tipler'
import { tarihYaz } from '../SeferSatiri'

const b = tr.seferler.belge
const c = b.cmrKutu

/** Tek yükün CMR taşıma belgesi: dikey A4, bilinen kutu numaralarıyla. Resmî e-CMR değildir. */
export function Cmr({ sefer: s, belge, yuk: by, firma, navlun }: { sefer: SeferKaydi; belge: SeferBelgesi; yuk: BelgeYuku; firma: BelgeFirmasi; navlun: boolean }) {
  const y = by.yuk
  const kutu = (no: number, [ad, en]: readonly string[], icerik?: ReactNode, sinif?: string) => (
    <div className={sinif} data-kutu={no}>
      <span className="n">{no}</span><span className="et">{ad} <i>/ {en}</i></span>
      {icerik}
    </div>
  )
  const adres = (ad: string, ...satirlar: string[]) => (ad || satirlar.some(Boolean)) && <p>{ad}{satirlar.filter(Boolean).map((x) => <small key={x}>{x}</small>)}</p>
  const arac = [belge.cekici && `${b.cekici} ${belge.cekici}`, belge.dorse && `${b.dorse} ${belge.dorse}`].filter(Boolean).join(' · ')
  return (
    <section className="kagit dikey" data-testid="cmr" aria-label={`CMR ${y.cmrNo}`}>
      <div className="cmr">
        {kutu(1, c.gonderici, adres(by.gonderici, y.gondericiAdres))}
        <div className="logo"><b>CMR</b><span>{b.cmrAd}<br />International Consignment Note</span><em>{y.cmrNo}</em></div>
        {kutu(2, c.alici, adres(y.alici, y.aliciAdres))}
        {kutu(16, c.tasiyici, adres(firma.ad, firma.adres, firma.telefon && `${b.tel} ${firma.telefon}`, arac, belge.surucu && `${b.surucu} ${belge.surucu}`))}
        {kutu(3, c.teslimYeri, adres(y.teslimYeri))}
        {kutu(17, c.sonrakiTasiyici, adres(belge.altTasiyici))}
        {kutu(4, c.yukleme, adres(y.yuklemeYeri, tarihYaz(y.yuklemeTarihi)))}
        {kutu(18, c.cekince)}
        {kutu(5, c.ekler, <p>{b.ladelist} {belge.ladelistNo}</p>, 'tam kisa')}
        <div className="mal">
          <table>
            <thead>
              <tr>
                {([[6, c.marka], [7, c.adet], [8, c.ambalaj], [9, c.malCinsi], [10, c.istatistik], [11, c.kg], [12, c.m3]] as const).map(([no, ad]) => (
                  <th key={no} className={no >= 11 ? 'r' : no === 9 ? 'genis' : undefined}><span className="n">{no}</span>{ad}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{s.no} / {by.sira}</td><td>{y.palet > 0 ? olcuYaz(y.palet) : ''}</td><td>{by.ambalaj}</td><td>{y.malCinsi}</td><td />
                <td className="r">{y.kg > 0 ? olcuYaz(y.kg) : ''}</td><td className="r">{y.m3 > 0 ? olcuYaz(y.m3, 2) : ''}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {kutu(13, c.talimat, s.not && <p><small className="kisalt">{s.not}</small></p>)}
        {kutu(19, c.ozel)}
        {kutu(14, c.odeme, navlun && <p data-testid="cmr-navlun">{b.navlun}: {paraYaz(y.navlun, s.paraBirimi)}<small>{b.vade(y.vadeGun)}</small></p>)}
        {kutu(21, c.duzenleme, adres(`${y.yuklemeYeri} · ${tarihYaz(y.yuklemeTarihi)}`))}
        <div className="uc">
          {kutu(22, c.imzaGonderici)}
          {kutu(23, c.imzaTasiyici, <p className="dip"><small>{firma.ad}</small></p>)}
          {kutu(24, c.imzaAlici, <p className="dip"><small>{b.yerTarih}</small></p>)}
        </div>
      </div>
      <div className="alt"><span>{[firma.ad, s.no, b.yukSirasi(by.sira, s.yukler.length)].join(' · ')}</span><span>{b.resmiDegil}</span></div>
    </section>
  )
}
