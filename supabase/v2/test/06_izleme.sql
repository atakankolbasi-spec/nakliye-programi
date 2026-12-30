-- Müşteri izleme bağlantısı testleri: kim üretir, bağlantı ne gösterir, ne göstermez, ne zaman kapanır.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set b1 b0000000-0000-0000-0000-000000000001
select test.giris(:'p');
select id as fa, ad as fad from public.firmalar where kod = 'aras' \gset
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select test.giris(:'a1');
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, null, true);
select public.depo_yaz('[
  {"alan":"ana/vehicles","kayit":"iv1","surum":0,"veri":{"id":"iv1","plate":"34 IZL 01"}},
  {"alan":"ana/orders","kayit":"io1","surum":0,"veri":{"id":"io1","code":"SP-9001","origin":"İSTANBUL","destination":"SOFYA","amount":3000,"currency":"EUR","customerId":"c1","delivery":"YÜKLENDİ"}},
  {"alan":"ana/orders","kayit":"io2","surum":0,"veri":{"id":"io2","code":"SP-9002","origin":"İSTANBUL","destination":"BELGRAD","amount":2500,"currency":"EUR","customerId":"c1"}},
  {"alan":"ana/trips","kayit":"it1","surum":0,"veri":{"id":"it1","code":"SF-9001","status":"YOLDA","origin":"İSTANBUL","destination":"BELGRAD","date":"2026-12-29","vehicleId":"iv1","driverId":"d1","orderIds":["io1","io2"],"cost":4000,"currency":"EUR","messages":[{"from":"MERKEZ","text":"GİZLİ NOT"}]}}
]'::jsonb) is not null as yazildi \gset

-- 1. Kim üretebilir
select test.anonim();
select test.hata_bekle('girişsiz: bağlantı üretilemez', $$select public.izleme_olustur('it1')$$, 'permission denied');
select test.hata_bekle('girişsiz: tablo okunamaz', 'select count(*) from public.izleme_baglantilari', 'permission denied');
select test.giris(:'a2');
select test.hata_bekle('seferlerde yetkisi olmayan personel üretemez', $$select public.izleme_olustur('it1')$$, 'yetki_yok');
select test.giris(:'b1');
select test.hata_bekle('başka firma bu sefere bağlantı üretemez', $$select public.izleme_olustur('it1')$$, 'gecersiz_kayit');
select test.giris(:'a1');
select test.hata_bekle('olmayan sefer', $$select public.izleme_olustur('yok')$$, 'gecersiz_kayit');
select test.hata_bekle('sıra satırı sefer değildir', $$select public.izleme_olustur('#sira')$$, 'gecersiz_kayit');
select test.hata_bekle('seferde olmayan sipariş', $$select public.izleme_olustur('it1', 'o1')$$, 'gecersiz_kayit');
select test.hata_bekle('süre 1–90 gün', $$select public.izleme_olustur('it1', null, 0)$$, 'gecersiz_kayit');
select test.hata_bekle('süre 1–90 gün (üst)', $$select public.izleme_olustur('it1', null, 91)$$, 'gecersiz_kayit');
select test.hata_bekle('yönetici de tabloya doğrudan erişemez', 'select count(*) from public.izleme_baglantilari', 'permission denied');
select public.izleme_olustur('it1') as k1 \gset
select public.izleme_olustur('it1', 'io2', 7) as k2 \gset
select test.esit('kod 64 karakterdir', length(:'k1')::text, '64');
select test.esit('her bağlantının kodu ayrıdır', (:'k1' <> :'k2')::text, 'true');

-- 2. Bağlantı ne gösterir
select test.anonim();
select public.izleme_bilgisi(:'k1') as bilgi \gset
select test.esit('girişsiz görülür: sefer, durum, güzergâh, plaka',
  (:'bilgi'::jsonb->>'firma') || '|' || (:'bilgi'::jsonb->>'sefer_no') || '|' || (:'bilgi'::jsonb->>'durum') || '|' || (:'bilgi'::jsonb->>'cikis') || '|' || (:'bilgi'::jsonb->>'varis') || '|' || (:'bilgi'::jsonb->>'plaka'),
  :'fad' || '|SF-9001|YOLDA|İSTANBUL|BELGRAD|34 IZL 01');
select test.esit('yükler sefer sırasıyla gelir',
  (select string_agg((y->>'no') || ':' || coalesce(y->>'teslim', '-'), ',') from jsonb_array_elements(:'bilgi'::jsonb->'yukler') y), 'SP-9001:YÜKLENDİ,SP-9002:-');
select test.esit('fiyat, maliyet, müşteri, sürücü ve mesaj verilmez',
  (:'bilgi' ~ '3000|2500|4000|amount|cost|customerId|c1"|driverId|d1"|GİZLİ|messages')::text, 'false');
select test.esit('yalnızca izin verilen alanlar döner',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(:'bilgi'::jsonb) k), 'cikis,durum,firma,gecerlilik,guncellendi,plaka,sefer_no,tarih,varis,yukler');
select test.esit('yük satırında yalnızca izin verilen alanlar döner',
  (select string_agg(k, ',' order by k) from jsonb_object_keys(:'bilgi'::jsonb->'yukler'->0) k), 'cikis,no,teslim,varis');
select test.esit('siparişe özel bağlantı yalnızca o yükü gösterir',
  (select string_agg(y->>'no', ',') from jsonb_array_elements(public.izleme_bilgisi(:'k2')->'yukler') y), 'SP-9002');

-- 3. Geçersiz kodlar bilgi vermez
select test.esit('yanlış kod boş döner', coalesce(public.izleme_bilgisi(repeat('a', 64))::text, 'yok'), 'yok');
select test.esit('kısa kod boş döner', coalesce(public.izleme_bilgisi(left(:'k1', 20))::text, 'yok'), 'yok');
select test.esit('boş kod boş döner', coalesce(public.izleme_bilgisi(null)::text, 'yok'), 'yok');

-- 4. Durum değişince bağlantı yeni durumu gösterir
select test.giris(:'a1');
select (public.depo_oku()) is not null as okundu \gset
select surum as sv from public.depo_oku() d, jsonb_to_recordset(d) as x(alan text, kayit text, surum bigint) where x.alan = 'ana/trips' and x.kayit = 'it1' \gset
select public.depo_yaz(format('[{"alan":"ana/trips","kayit":"it1","surum":%s,"veri":{"id":"it1","code":"SF-9001","status":"TESLİM EDİLDİ","origin":"İSTANBUL","destination":"BELGRAD","date":"2026-12-29","vehicleId":"iv1","orderIds":["io1","io2"]}}]', :'sv')::jsonb) is not null as guncellendi \gset
select test.anonim();
select test.esit('bağlantı güncel durumu gösterir', public.izleme_bilgisi(:'k1')->>'durum', 'TESLİM EDİLDİ');

-- 5. Kapatma: iptal, süre, firma durdurma
select test.giris(:'b1');
select test.esit('başka firma bu seferin bağlantılarını kapatamaz', public.izleme_iptal('it1')::text, '0');
select test.giris(:'a2');
select test.hata_bekle('yetkisiz personel kapatamaz', $$select public.izleme_iptal('it1')$$, 'yetki_yok');
select test.giris(:'a1');
select test.esit('yönetici seferin iki bağlantısını da kapatır', public.izleme_iptal('it1')::text, '2');
select test.anonim();
select test.esit('kapatılan bağlantı boş döner', coalesce(public.izleme_bilgisi(:'k1')::text, 'yok'), 'yok');
select test.giris(:'a1');
select public.izleme_olustur('it1', null, 1) as k3 \gset
select test.sahip();
update public.izleme_baglantilari set son_gecerlilik = now() - interval '1 minute' where kod = :'k3';
select test.anonim();
select test.esit('süresi dolan bağlantı boş döner', coalesce(public.izleme_bilgisi(:'k3')::text, 'yok'), 'yok');
select test.giris(:'a1');
select public.izleme_olustur('it1') as k4 \gset
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.anonim();
select test.esit('durdurulan firmanın bağlantısı boş döner', coalesce(public.izleme_bilgisi(:'k4')::text, 'yok'), 'yok');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select test.anonim();
select test.esit('firma açılınca bağlantı yeniden çalışır', public.izleme_bilgisi(:'k4')->>'sefer_no', 'SF-9001');
