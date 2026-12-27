import { Link } from 'react-router-dom'
import { useKok } from '../kabuk/Kabuk'
import { tr } from '../metin/tr'

export function Bulunamadi() {
  const kok = useKok()
  return (
    <div className="orta">
      <div>
        <h1>{tr.genel.bulunamadi}</h1>
        <p>{tr.genel.bulunamadiAciklama}</p>
        <Link className="btn gold" to={kok || '/'}>
          {tr.menu.pano}
        </Link>
      </div>
    </div>
  )
}
