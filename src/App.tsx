import { useMemo } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Kabuk } from './kabuk/Kabuk'
import { tr } from './metin/tr'
import { Bulunamadi } from './sayfalar/Bulunamadi'
import { Yakinda } from './sayfalar/Yakinda'
import { AnaPano } from './sayfalar/pano/AnaPano'
import { SeferListesi } from './sayfalar/seferler/SeferListesi'
import { demoKaynak } from './veri/demo'
import { KaynakSaglayici } from './veri/KaynakBaglami'

export function App() {
  // Örnek veri modu. `?bugun=YYYY-AA-GG` ile örnek verinin "bugün"ü değiştirilebilir (test için).
  const kaynak = useMemo(() => demoKaynak(new URLSearchParams(window.location.search).get('bugun') ?? undefined), [])
  return (
    <KaynakSaglayici kaynak={kaynak}>
      <BrowserRouter>
        <Routes>
          <Route element={<Kabuk />}>
            <Route index element={<AnaPano />} />
            <Route path="seferler" element={<SeferListesi />} />
            <Route path="cariler" element={<Yakinda baslik={tr.menu.cariler} />} />
            <Route path="filo" element={<Yakinda baslik={tr.menu.filo} />} />
            <Route path="suruculer" element={<Yakinda baslik={tr.menu.suruculer} />} />
            <Route path="*" element={<Bulunamadi />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </KaynakSaglayici>
  )
}
