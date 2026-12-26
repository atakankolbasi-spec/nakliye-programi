import { tr } from '../metin/tr'

export function Yakinda({ baslik }: { baslik: string }) {
  return (
    <div className="orta">
      <div>
        <h1>
          <b>{baslik}</b>
        </h1>
        <p>{tr.genel.hazirlaniyor}</p>
      </div>
    </div>
  )
}
