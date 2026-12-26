import { Link } from 'react-router-dom'
import { tr } from '../metin/tr'

export function Bulunamadi() {
  return (
    <div className="orta">
      <div>
        <h1>{tr.genel.bulunamadi}</h1>
        <p>{tr.genel.bulunamadiAciklama}</p>
        <Link className="btn gold" to="/">
          {tr.menu.pano}
        </Link>
      </div>
    </div>
  )
}
