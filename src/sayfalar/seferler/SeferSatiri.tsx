import { paraYaz, seferKar, seferSatis, yuklemeTarihi } from '../../alan/hesap'
import type { Arac, Cari, Sefer, Surucu } from '../../alan/tipler'
import { tr } from '../../metin/tr'
import { guzergah } from '../pano/grafikVerisi'
import { durumBilgisi } from './durum'

export interface Sozluk {
  cariler: Cari[]
  araclar: Arac[]
  suruculer: Surucu[]
}

/** '2026-12-28' → '28.12.2026'. Geçersizse '—'. */
export const tarihYaz = (iso: string): string => {
  const [y, a, g] = iso.split('-')
  return y && a && g ? `${g}.${a}.${y}` : '—'
}

export function SeferSatiri({ sefer: s, sozluk }: { sefer: Sefer; sozluk: Sozluk }) {
  const cari = (id: string) => sozluk.cariler.find((c) => c.id === id)?.ad ?? '—'
  const plaka = (id?: string) => sozluk.araclar.find((a) => a.id === id)?.plaka
  const musteriler = new Set(s.yukler.map((y) => y.musteriId))
  const sonTeslim = s.yukler.map((y) => y.teslimTarihi).sort().at(-1) ?? ''
  const kar = seferKar(s)
  const durum = durumBilgisi(s.durum)
  const arac =
    s.arac.kaynak === 'ozmal'
      ? { ust: plaka(s.arac.cekiciId) ?? '—', alt: plaka(s.arac.dorseId) ?? '', surucu: sozluk.suruculer.find((x) => x.id === (s.arac as { surucuId: string }).surucuId)?.ad ?? '—' }
      : { ust: tr.seferler.tedarikci, alt: `${cari(s.arac.tedarikciId)} · ${s.arac.plaka}`, surucu: s.arac.surucuAdi || '—' }
  return (
    <tr>
      <td className="no">{s.no}</td>
      <td>
        {tarihYaz(yuklemeTarihi(s))}
        <small>
          {tr.seferler.teslim} {tarihYaz(sonTeslim)}
        </small>
      </td>
      <td>
        {guzergah(s)}
        <span className={`tg ${s.tur}`}>{tr.tur[s.tur]}</span>
        <small>
          {s.yukler.length > 1
            ? tr.seferler.yukVeMusteri(s.yukler.length, musteriler.size)
            : s.yukler[0] ? cari(s.yukler[0].musteriId) : '—'}
        </small>
      </td>
      <td>
        {arac.ust}
        <small>{arac.alt}</small>
      </td>
      <td>{arac.surucu}</td>
      <td className="r">{paraYaz(seferSatis(s), s.paraBirimi)}</td>
      <td className={`r ${kar < 0 ? 'neg' : 'pos'}`}>{paraYaz(kar, s.paraBirimi)}</td>
      <td>
        <span className="st" style={{ borderLeftColor: durum.renk }}>{durum.ad}</span>
      </td>
    </tr>
  )
}

export function SeferTablosu({ seferler, sozluk, bosYazi }: { seferler: Sefer[]; sozluk: Sozluk; bosYazi: string }) {
  const s = tr.seferler.sutun
  if (seferler.length === 0) return <p className="bos">{bosYazi}</p>
  return (
    <div className="tablo">
      <table>
        <thead>
          <tr>
            <th>{s.sefer}</th>
            <th>{s.yukleme}</th>
            <th>{s.guzergah}</th>
            <th>{s.arac}</th>
            <th>{s.surucu}</th>
            <th className="r">{s.navlun}</th>
            <th className="r">{s.kar}</th>
            <th>{s.durum}</th>
          </tr>
        </thead>
        <tbody>
          {seferler.map((x) => (
            <SeferSatiri key={x.id} sefer={x} sozluk={sozluk} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
