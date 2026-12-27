import { tr } from '../../../metin/tr'

const renkler = ['var(--g)', 'var(--grn)', 'var(--blu)', 'var(--vio)', 'var(--org)']

export function YatayCubuk({ veri, yaz }: { veri: { ad: string; gelir: number }[]; yaz: (n: number) => string }) {
  if (veri.length === 0) return <p className="bos">{tr.genel.veriYok}</p>
  const enBuyuk = Math.max(...veri.map((v) => v.gelir))
  return (
    <div>
      {veri.map((v, i) => (
        <div className="hb" key={`${i}-${v.ad}`}>
          <span title={v.ad}>{v.ad}</span>
          <div>
            <i style={{ width: `${(v.gelir / enBuyuk) * 100}%`, background: renkler[i % renkler.length] }} />
          </div>
          <b>{yaz(v.gelir)}</b>
        </div>
      ))}
    </div>
  )
}
