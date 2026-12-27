import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { AtamaOzeti } from '../../filo/ozet'
import type { GorunenDurum } from '../../filo/tipler'
import { Simge } from '../../kabuk/Simge'
import { tr } from '../../metin/tr'
import { hataMetni } from '../../oturum/hataMetni'

export const SAYFA_BOYU = 10
const k = tr.kayit

/** Listeyi yükler; yazma işlemlerinde hatayı gösterir ve listeyi tazeler. */
export function useListe<K>(kaynak: { liste(): Promise<K[]> }) {
  const [liste, setListe] = useState<K[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const yukle = useCallback(async () => {
    try {
      setListe(await kaynak.liste())
    } catch (e) {
      setHata(hataMetni(e))
      setListe((o) => o ?? [])
    }
  }, [kaynak])
  useEffect(() => {
    void yukle()
  }, [yukle])
  const yap = async (is: () => Promise<void>) => {
    setMesgul(true)
    setHata(null)
    try {
      await is()
    } catch (e) {
      setHata(hataMetni(e))
    }
    await yukle()
    setMesgul(false)
  }
  return { liste, hata, mesgul, yukle, yap }
}

export function DurumRozeti({ durum }: { durum: GorunenDurum }) {
  return <span className={`dr ${durum}`}><i />{tr.aracDurumu[durum]}</span>
}

/** "Şu anki sefer" hücresi: sefer no ve güzergâh, yoksa çizgi. */
export function SeferHucresi({ ozet }: { ozet?: AtamaOzeti }) {
  return ozet?.acik ? <span className="sef"><b>{ozet.acik.no}</b><small>{ozet.acik.guzergah}</small></span> : <span className="yok">{k.yok}</span>
}

/** Satır sonundaki düğmeler: görüntüle; yazabilen için düzenle ve sil (onaylı) ya da geri al. */
export function SatirIslemleri({ etiket, yazabilir, silindi, onayda, mesgul, gor, duzenle, silIste, silVazgec, sil, geriAl }: {
  etiket: { gor: string; duzenle: string; sil: string; geriAl: string }
  yazabilir: boolean
  silindi: boolean
  /** Bu satır için silme onayı bekleniyor mu. */
  onayda: boolean
  mesgul: boolean
  gor(): void
  duzenle(): void
  silIste(): void
  silVazgec(): void
  sil(): void
  geriAl(): void
}) {
  if (onayda)
    return (
      <span className="onay">
        <button className="btn kirmizi" disabled={mesgul} onClick={sil}>{k.silOnay}</button>
        <button className="btn" onClick={silVazgec}>{tr.genel.vazgec}</button>
      </span>
    )
  return (
    <span className="isl">
      <button aria-label={etiket.gor} title={etiket.gor} onClick={gor}><Simge ad="eye" /></button>
      {yazabilir && !silindi && (
        <>
          <button aria-label={etiket.duzenle} title={etiket.duzenle} onClick={duzenle}><Simge ad="edit" /></button>
          <button className="sil" aria-label={etiket.sil} title={etiket.sil} onClick={silIste}><Simge ad="trash" /></button>
        </>
      )}
      {yazabilir && silindi && (
        <button aria-label={etiket.geriAl} title={etiket.geriAl} disabled={mesgul} onClick={geriAl}><Simge ad="undo" /></button>
      )}
    </span>
  )
}

/** Tablonun altı: kaçıncı kayıtlar gösteriliyor ve sayfa düğmeleri. */
export function AltBilgi({ toplam, sayfa, sayfaSec, yazi }: { toplam: number; sayfa: number; sayfaSec(n: number): void; yazi(toplam: number, bas: number, bit: number): string }) {
  const son = Math.max(1, Math.ceil(toplam / SAYFA_BOYU))
  return (
    <div className="foot">
      <span>{yazi(toplam, (sayfa - 1) * SAYFA_BOYU + 1, Math.min(sayfa * SAYFA_BOYU, toplam))}</span>
      {son > 1 && (
        <span className="pg">
          <button aria-label={tr.seferler.oncekiSayfa} disabled={sayfa <= 1} onClick={() => sayfaSec(sayfa - 1)}>‹</button>
          {Array.from({ length: son }, (_, i) => i + 1).filter((n) => n === 1 || n === son || Math.abs(n - sayfa) <= 1).map((n) => (
            <button key={n} aria-current={n === sayfa ? 'page' : undefined} onClick={() => sayfaSec(n)}>{n}</button>
          ))}
          <button aria-label={tr.seferler.sonrakiSayfa} disabled={sayfa >= son} onClick={() => sayfaSec(sayfa + 1)}>›</button>
        </span>
      )}
    </div>
  )
}

/** Geçerli sayfayı ve o sayfadaki kayıtları verir (liste kısalırsa son sayfaya çekilir). */
export function sayfala<K>(liste: K[], sayfa: number): { sayfa: number; kayitlar: K[] } {
  const gecerli = Math.min(Math.max(1, sayfa), Math.max(1, Math.ceil(liste.length / SAYFA_BOYU)))
  return { sayfa: gecerli, kayitlar: liste.slice((gecerli - 1) * SAYFA_BOYU, gecerli * SAYFA_BOYU) }
}

/** Liste boşken gösterilen yazı ya da ilk kaydı ekleme çağrısı. */
export function BosListe({ yukleniyor, silinenler, kayitVar, yazabilir, yazi, ekle }: {
  yukleniyor: boolean
  silinenler: boolean
  /** Süzgeçten bağımsız olarak silinmemiş kayıt var mı. */
  kayitVar: boolean
  yazabilir: boolean
  yazi: { silinenYok: string; bulunamadi: string; bosBaslik: string; bosAciklama: string; bosSaltOkunur: string; ilk: string }
  ekle(): void
}): ReactNode {
  if (yukleniyor) return <p className="bos">{tr.genel.yukleniyor}</p>
  if (silinenler) return <p className="bos">{yazi.silinenYok}</p>
  if (kayitVar) return <p className="bos">{yazi.bulunamadi}</p>
  return (
    <div className="bos-durum">
      <b>{yazi.bosBaslik}</b>
      <span>{yazabilir ? yazi.bosAciklama : yazi.bosSaltOkunur}</span>
      {yazabilir && <button className="btn gold" onClick={ekle}><Simge ad="plus" />{yazi.ilk}</button>}
    </div>
  )
}
