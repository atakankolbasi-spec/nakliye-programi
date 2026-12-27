import { useMemo } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { bellekCariler } from './cari/bellek'
import { CariSaglayici } from './cari/CariBaglami'
import { demoCariler } from './cari/demoCariler'
import { Kabuk } from './kabuk/Kabuk'
import { tr } from './metin/tr'
import { OturumSaglayici, useOturum } from './oturum/OturumBaglami'
import { ortamSec, type Ortam } from './oturum/secim'
import { denemeDurumu, yazabilir, yerelBugun } from './oturum/yetki'
import { Bulunamadi } from './sayfalar/Bulunamadi'
import { Yakinda } from './sayfalar/Yakinda'
import { Kullanicilar } from './sayfalar/ayarlar/Kullanicilar'
import { Cariler } from './sayfalar/cariler/Cariler'
import { DavetKabul } from './sayfalar/giris/DavetKabul'
import { FirmaKur } from './sayfalar/giris/FirmaKur'
import { Giris } from './sayfalar/giris/Giris'
import { Kayit } from './sayfalar/giris/Kayit'
import { GirisKabugu } from './sayfalar/giris/parcalar'
import { SifremiUnuttum } from './sayfalar/giris/SifremiUnuttum'
import { SifreYenile } from './sayfalar/giris/SifreYenile'
import { AnaPano } from './sayfalar/pano/AnaPano'
import { SeferListesi } from './sayfalar/seferler/SeferListesi'
import { bosKaynak } from './veri/bos'
import { demoKaynak } from './veri/demo'
import { KaynakSaglayici } from './veri/KaynakBaglami'

/** Örnek veriyle, giriş gerektirmeyen gezinti. `?bugun=YYYY-AA-GG` örnek verinin "bugün"ünü değiştirir (test için). */
function DemoKabugu() {
  const kaynak = useMemo(() => demoKaynak(new URLSearchParams(window.location.search).get('bugun') ?? undefined), [])
  // Örnek cariler yalnızca bellekte durur; sayfa yenilenince baştaki haline döner.
  const cariler = useMemo(() => bellekCariler(undefined, { firmaId: 'demo', yazabilir: true }, demoCariler), [])
  return (
    <KaynakSaglayici kaynak={kaynak}>
      <CariSaglayici kaynak={cariler} yazabilir>
        <Kabuk kok="/demo" demo />
      </CariSaglayici>
    </KaynakSaglayici>
  )
}

/** Giriş ve firma gerektiren sayfaların kabuğu. */
function KorumaliKabuk({ ortam }: { ortam: Ortam }) {
  const { oturum, yukleniyor } = useOturum()
  const konum = useLocation()
  const kaynak = useMemo(() => (oturum?.firma ? bosKaynak(oturum) : null), [oturum])
  const firma = oturum?.firma ?? null
  const rol = oturum?.rol ?? null
  // Ekrandaki düğmeler buna göre gizlenir; asıl engel veritabanı kurallarındadır.
  const yazar = !!firma && yazabilir(rol) && !denemeDurumu(firma, yerelBugun()).saltOkunur
  const cariler = useMemo(() => (firma ? ortam.cariler({ firmaId: firma.id, yazabilir: yazar }) : null), [ortam, firma, yazar])
  if (yukleniyor) return null
  if (!oturum) return <Navigate to="/giris" replace state={{ donus: konum.pathname + konum.search }} />
  if (!kaynak || !cariler) return <Navigate to="/firma-kur" replace />
  return (
    <KaynakSaglayici kaynak={kaynak}>
      <CariSaglayici kaynak={cariler} yazabilir={yazar}>
        <Kabuk />
      </CariSaglayici>
    </KaynakSaglayici>
  )
}

/** Giriş ve kayıt sayfaları: giriş yapmış kişi buraya gelirse istediği sayfaya (yoksa panoya) gider. */
function MisafirKabugu() {
  const { oturum, yukleniyor } = useOturum()
  const donus = (useLocation().state as { donus?: string } | null)?.donus
  if (yukleniyor) return null
  if (oturum) return <Navigate to={donus ?? '/'} replace />
  return <GirisKabugu />
}

const sayfalar = (
  <>
    <Route index element={<AnaPano />} />
    <Route path="seferler" element={<SeferListesi />} />
    <Route path="cariler" element={<Cariler />} />
    <Route path="filo" element={<Yakinda baslik={tr.menu.filo} />} />
    <Route path="suruculer" element={<Yakinda baslik={tr.menu.suruculer} />} />
  </>
)

export function App() {
  const ortam = useMemo(ortamSec, [])
  return (
    <OturumSaglayici kaynak={ortam.oturum}>
      <BrowserRouter>
        <Routes>
          <Route path="/demo" element={<DemoKabugu />}>
            {sayfalar}
            <Route path="*" element={<Bulunamadi />} />
          </Route>
          <Route element={<MisafirKabugu />}>
            <Route path="/giris" element={<Giris />} />
            <Route path="/kayit" element={<Kayit />} />
            <Route path="/sifremi-unuttum" element={<SifremiUnuttum />} />
          </Route>
          <Route path="/sifre-yenile" element={<SifreYenile />} />
          <Route path="/davet/:kod" element={<DavetKabul />} />
          <Route path="/firma-kur" element={<FirmaKur />} />
          <Route path="/" element={<KorumaliKabuk ortam={ortam} />}>
            {sayfalar}
            <Route path="ayarlar/kullanicilar" element={<Kullanicilar />} />
            <Route path="*" element={<Bulunamadi />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </OturumSaglayici>
  )
}
