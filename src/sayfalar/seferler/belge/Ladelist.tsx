import { paraYaz } from '../../../alan/hesap'
import { tr } from '../../../metin/tr'
import type { BelgeFirmasi, SeferBelgesi } from '../../../sefer/belge'
import { SEFER_SINIRI, olcuYaz } from '../../../sefer/kural'
import type { SeferKaydi } from '../../../sefer/tipler'
import { tarihYaz } from '../SeferSatiri'

const b = tr.seferler.belge
export const firmaSatiri = (f: BelgeFirmasi): string => [f.adres, f.telefon && `${b.tel} ${f.telefon}`].filter(Boolean).join(' · ')

/** Yükleme listesi: yatay A4, seferdeki her yük bir satır. */
export function Ladelist({ sefer: s, belge, firma, navlun }: { sefer: SeferKaydi; belge: SeferBelgesi; firma: BelgeFirmasi; navlun: boolean }) {
  const t = belge.toplam
  /** Girilmemiş (sıfır) ölçü kâğıtta boş bırakılır; elle doldurulabilir. */
  const olcu = (n: number, kesir = 0) => (n > 0 ? olcuYaz(n, kesir) : '')
  const kutu = (ad: string, deger: string) => <div><span className="et">{ad}</span><b>{deger || b.bos}</b></div>
  return (
    <section className="kagit yatay" data-testid="ladelist" aria-label={`${b.ladelist} ${belge.ladelistNo}`}>
      <div className="bas">
        <div className="f"><b>{firma.ad}</b><span>{firmaSatiri(firma)}</span></div>
        <div className="b"><b>{b.ladelist}</b><span>{b.yuklemeListesi} · {belge.ladelistNo}</span></div>
      </div>
      <div className="kutular">
        {kutu(b.seferNo, s.no)}
        {kutu(b.yuklemeTarihi, tarihYaz(belge.tarih))}
        {kutu(b.cekici, belge.cekici)}
        {kutu(b.dorse, belge.dorse)}
        {kutu(b.surucu, belge.surucu)}
        {kutu(b.guzergah, belge.guzergah)}
        {kutu(b.seferTuru, tr.tur[s.tur])}
      </div>
      <table>
        <thead>
          <tr>
            <th className="dar">{b.sira}</th><th>{b.gonderici}</th><th>{b.alici}</th><th>{b.malCinsi}</th><th>{b.yuklemeYeri}</th><th>{b.teslimYeri}</th><th>{b.teslimTarihi}</th>
            <th className="r">{b.palet}</th><th className="r">{b.kg}</th><th className="r">{b.m3}</th><th className="r">{b.ldm}</th>{navlun && <th className="r">{b.navlun}</th>}
          </tr>
        </thead>
        <tbody>
          {belge.yukler.map(({ yuk: y, sira, gonderici }) => (
            <tr key={y.id}>
              <td>{sira}</td><td>{gonderici}</td><td>{y.alici}</td><td>{y.malCinsi}</td><td>{y.yuklemeYeri}</td><td>{y.teslimYeri}</td><td>{tarihYaz(y.teslimTarihi)}</td>
              <td className="r">{olcu(y.palet)}</td><td className="r">{olcu(y.kg)}</td><td className="r">{olcu(y.m3, 2)}</td><td className="r">{olcu(y.ldm, 2)}</td>
              {navlun && <td className="r">{paraYaz(y.navlun, s.paraBirimi)}</td>}
            </tr>
          ))}
          <tr className="toplam" data-testid="ladelist-toplam">
            <td colSpan={7}>{b.toplam(s.yukler.length, t.musteri)} — {b.doluluk(t.palet, SEFER_SINIRI.dorsePalet, olcuYaz(t.ldm, 2), olcuYaz(SEFER_SINIRI.dorseLdm, 2))}</td>
            <td className="r">{olcu(t.palet)}</td><td className="r">{olcu(t.kg)}</td><td className="r">{olcu(t.m3, 2)}</td><td className="r">{olcu(t.ldm, 2)}</td>
            {navlun && <td className="r">{paraYaz(t.navlun, s.paraBirimi)}</td>}
          </tr>
        </tbody>
      </table>
      <div className="not"><span className="et">{b.notlar}</span>{s.not}</div>
      <div className="imzalar">
        <div><b>{b.yukleyen}</b><span>{b.imzaTarih}</span></div>
        <div><b>{b.surucu}</b><span>{[belge.surucu, b.imza].filter(Boolean).join(' · ')}</span></div>
        <div><b>{b.teslimAlan}</b><span>{b.imzaKase}</span></div>
      </div>
      <div className="alt"><span>{[firma.ad, s.no, belge.ladelistNo].join(' · ')}</span></div>
    </section>
  )
}
