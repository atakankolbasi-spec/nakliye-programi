import { useMemo } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { bellekCariler } from './cari/bellek'
import { CariSaglayici } from './cari/CariBaglami'
import { demoCariler } from './cari/demoCariler'
import { bellekAraclar, bellekSuruculer } from './filo/bellek'
import { demoAraclar, demoSuruculer } from './filo/demoFilo'
import { FiloSaglayici } from './filo/FiloBaglami'
import { Kabuk } from './kabuk/Kabuk'
import { OturumSaglayici, useOturum } from './oturum/OturumBaglami'
import { ortamSec, type Ortam } from './oturum/secim'
import { denemeDurumu, yazabilir, yerelBugun } from './oturum/yetki'
import { Bulunamadi } from './sayfalar/Bulunamadi'
import { Kullanicilar } from './sayfalar/ayarlar/Kullanicilar'
import { Cariler } from './sayfalar/cariler/Cariler'
import { Filo } from './sayfalar/filo/Filo'
import { DavetKabul } from './sayfalar/giris/DavetKabul'
import { FirmaKur } from './sayfalar/giris/FirmaKur'
import { Giris } from './sayfalar/giris/Giris'
import { Kayit } from './sayfalar/giris/Kayit'
import { GirisKabugu } from './sayfalar/giris/parcalar'
import { SifremiUnuttum } from './sayfalar/giris/SifremiUnuttum'
import { SifreYenile } from './sayfalar/giris/SifreYenile'
import { AnaPano } from './sayfalar/pano/AnaPano'
import { Seferler } from './sayfalar/seferler/Seferler'
import { Suruculer } from './sayfalar/suruculer/Suruculer'
import { bellekSeferler, seferdenKayit } from './sefer/bellek'
import { SeferSaglayici } from './sefer/SeferBaglami'
import { bosKaynak } from './veri/bos'
import { seferler as demoSeferler } from './veri/demoVeri'
import { kayitKaynagi } from './veri/kayit'
import { demoKaynak } from './veri/demo'
import { KaynakSaglayici } from './veri/KaynakBaglami'

/** Örnek veriyle, giriş gerektirmeyen gezinti. `?bugun=YYYY-AA-GG` örnek verinin "bugün"ünü değiştirir (test için). */
function DemoKabugu() {
  // Örnek kayıtlar yalnızca bellekte durur; sayfa yenilenince baştaki haline döner.
  const d = useMemo(() => {
    const demo = demoKaynak(new URLSearchParams(window.location.search).get('bugun') ?? undefined)
    const kim = { firmaId: 'demo', yazabilir: true, kimlikGorur: true }
    const k = {
      seferler: bellekSeferler(undefined, kim, demoSeferler.map(seferdenKayit)), cariler: bellekCariler(undefined, kim, demoCariler),
      araclar: bellekAraclar(undefined, kim, demoAraclar), suruculer: bellekSuruculer(undefined, kim, demoSuruculer),
    }
    return { ...k, kaynak: kayitKaynagi(demo.bugun, demo.firma, k) }
  }, [])
  return (
    <KaynakSaglayici kaynak={d.kaynak}>
      <CariSaglayici kaynak={d.cariler} yazabilir>
        <FiloSaglayici araclar={d.araclar} suruculer={d.suruculer} yazabilir kimlikGorur>
          <SeferSaglayici kaynak={d.seferler} yazabilir>
            <Kabuk kok="/demo" demo />
          </SeferSaglayici>
        </FiloSaglayici>
      </CariSaglayici>
    </KaynakSaglayici>
  )
}

/** Giriş ve firma gerektiren sayfaların kabuğu. */
function KorumaliKabuk({ ortam }: { ortam: Ortam }) {
  const { oturum, yukleniyor } = useOturum()
  const konum = useLocation()
  const firma = oturum?.firma ?? null
  const rol = oturum?.rol ?? null
  // Ekrandaki düğmeler buna göre gizlenir; asıl engel veritabanı kurallarındadır.
  const yazar = !!firma && yazabilir(rol) && !denemeDurumu(firma, yerelBugun()).saltOkunur
  // Sürücülerin kimlik bilgisini rol belirler; firma salt okunur olsa da yönetici ve operasyon görür.
  const kimlikGorur = yazabilir(rol)
  const d = useMemo(() => {
    if (!oturum || !firma) return null
    const kim = { firmaId: firma.id, yazabilir: yazar, kimlikGorur }
    const k = { seferler: ortam.seferler(kim), cariler: ortam.cariler(kim), araclar: ortam.araclar(kim), suruculer: ortam.suruculer(kim) }
    const bos = bosKaynak(oturum)
    return { ...k, kaynak: kayitKaynagi(bos.bugun, bos.firma, k) }
  }, [ortam, oturum, firma, yazar, kimlikGorur])
  if (yukleniyor) return null
  if (!oturum) return <Navigate to="/giris" replace state={{ donus: konum.pathname + konum.search }} />
  if (!d) return <Navigate to="/firma-kur" replace />
  return (
    <KaynakSaglayici kaynak={d.kaynak}>
      <CariSaglayici kaynak={d.cariler} yazabilir={yazar}>
        <FiloSaglayici araclar={d.araclar} suruculer={d.suruculer} yazabilir={yazar} kimlikGorur={kimlikGorur}>
          <SeferSaglayici kaynak={d.seferler} yazabilir={yazar}>
            <Kabuk />
          </SeferSaglayici>
        </FiloSaglayici>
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
    <Route path="seferler" element={<Seferler />} />
    <Route path="cariler" element={<Cariler />} />
    <Route path="filo" element={<Filo />} />
    <Route path="suruculer" element={<Suruculer />} />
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
