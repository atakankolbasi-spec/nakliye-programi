# ASSET KAYNAKLARI

## TIR SAHNESİ

`assets/truck-scene.png`, bu proje için yerleşik image_gen aracıyla üretildi.
TraxOps'tan veya başka bir filo ürününden alınmadı.

Üretim istemi:

> Create a cinematic photorealistic premium website dashboard decorative asset,
> a completely unbranded matte graphite European long haul semi truck and dark
> curtain trailer viewed front three quarter, truck pointing left, parked on a
> sweeping curved asphalt roadway. Ultra wide landscape 3:1 composition.
> Vehicle confined to right 65% of image, left 35% deep near black empty shadow
> fading naturally. Black mountains silhouetted on horizon at dusk, restrained
> warm champagne rim lighting, subtle silver headlights, sophisticated black
> automotive campaign photography, no gold paint, no text, no logos, no lettering
> or registration plates, no icons or interface. Dark enough to integrate with
> matte black application UI, dramatic yet physically believable. Truck entirely
> in frame. High end architectural cinematic materials, highly detailed wheels,
> bodywork and road.

## HARİTA

`assets/europe.svg`: Natural Earth ülke sınırları, `world-atlas` dağıtımı üzerinden
`scripts/build-map.mjs` ile SVG'ye çevrildi. Natural Earth verileri kamu malıdır.
Kaynak: https://github.com/topojson/world-atlas

Harita verisi yereldir; uygulama harita hizmetine kayıt/konum göndermez.

## YAZI TİPİ

Manrope, SIL Open Font License 1.1. WOFF2 dosyaları yerel saklanır.
Lisans: `assets/fonts/OFL.txt`.
Kaynak: https://github.com/googlefonts/manrope
Paket kaynağı: https://www.npmjs.com/package/@fontsource-variable/manrope

## MEVCUT GELİŞTİRME PAKETLERİ

Kurulum için ön onay istenmesi talimatından önce npm kayıt kaynağından alındılar:

- `@playwright/test` 1.66.1 — https://www.npmjs.com/package/@playwright/test
- `d3-geo` 3.1.2 — https://www.npmjs.com/package/d3-geo
- `topojson-client` 3.1.0 — https://www.npmjs.com/package/topojson-client
- `world-atlas` 2.0.2 — https://www.npmjs.com/package/world-atlas
- `@fontsource-variable/manrope` 6.0.0 — yukarıdaki kaynak.

Playwright'ın Chromium test tarayıcısı da aynı talimattan önce Playwright'ın
resmî indirme sunucularından kuruldu. Talimattan sonra yeni paket/tarayıcı kurulmadı.
Tam sürüm ve kaynaklar `package-lock.json` içinde sabitlenmiştir.

Çalışan arayüzde uzaktan paket, yazı tipi, izleyici veya harita isteği yoktur.
