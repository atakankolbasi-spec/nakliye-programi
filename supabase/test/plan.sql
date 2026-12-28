-- Yükleme planı testleri: boşaltma sırası sütunu ve sefer_bosaltma_sirala işlevi.
-- belgeler.sql'in kurduğu firma (e1), üyeler (k1 yönetici, k2 operasyon, k3 görüntüleyici) ve öteki firma (e2, k4) kullanılır.
\set e1 e1000000-0000-0000-0000-0000000000ff
\set k1 e1000000-0000-0000-0000-000000000011
\set k2 e1000000-0000-0000-0000-000000000012
\set k3 e1000000-0000-0000-0000-000000000013
\set k4 e2000000-0000-0000-0000-000000000011
\set m1 e1000000-0000-0000-0000-0000000000c1
\set c1 e1000000-0000-0000-0000-0000000000a1
\set s1 e1000000-0000-0000-0000-0000000000d1
select test.sahip();
select test.esit('mevcut yüklerde boşaltma sırası boş başlar', (select count(*) from public.sefer_yukleri where bosaltma_sira is not null)::text, '0');
select count(*) as onceki_yuk from public.sefer_yukleri \gset

select test.giris(:'k2');
\set sefer '{"tur":"yurtdisi","cekici_id":"' :c1 '","surucu_id":"' :s1 '"}'
\set y '{"musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04","palet":5}'
select public.sefer_kaydet(null, :'sefer', ('[' || :'y' || ',' || :'y' || ',' || :'y' || ']')::jsonb) as sf \gset
select public.sefer_kaydet(null, :'sefer', ('[' || :'y' || ']')::jsonb) as sf2 \gset
select id as a from public.sefer_yukleri where sefer_id = :'sf' and sira = 1 \gset
select id as b from public.sefer_yukleri where sefer_id = :'sf' and sira = 2 \gset
select id as c from public.sefer_yukleri where sefer_id = :'sf' and sira = 3 \gset
select id as d from public.sefer_yukleri where sefer_id = :'sf2' \gset
select test.esit('yeni yük sırasız başlar', (select count(*) from public.sefer_yukleri where sefer_id = :'sf' and bosaltma_sira is null)::text, '3');

select public.sefer_bosaltma_sirala(:'sf', array[:'b', :'c', :'a']::uuid[]) \g /dev/null
select test.esit('operasyon boşaltma sırasını kaydeder', (select string_agg(sira || ':' || bosaltma_sira, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '1:3,2:1,3:2');
select test.esit('yük sırası, CMR numarası ve palet değişmez', (select string_agg(sira || '/' || palet, ',' order by sira) || '|' || count(distinct cmr_sira) from public.sefer_yukleri where sefer_id = :'sf'), '1/5,2/5,3/5|3');
select test.esit('öteki seferin yükü etkilenmez', (select coalesce(bosaltma_sira::text, 'boş') from public.sefer_yukleri where id = :'d'), 'boş');
select public.sefer_bosaltma_sirala(:'sf', array[:'a', :'b', :'c']::uuid[]) \g /dev/null
select test.esit('sıra yeniden kaydedilebilir', (select string_agg(bosaltma_sira::text, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '1,2,3');

select test.hata_bekle('eksik liste reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[%L, %L]::uuid[])', :'sf', :'a', :'b'), 'gecersiz_kayit');
select test.hata_bekle('yinelenen yük reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[%L, %L, %L]::uuid[])', :'sf', :'a', :'b', :'b'), 'gecersiz_kayit');
select test.hata_bekle('fazla yük reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[%L, %L, %L, %L]::uuid[])', :'sf', :'a', :'b', :'c', :'d'), 'gecersiz_kayit');
select test.hata_bekle('başka seferin yükü reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[%L, %L, %L]::uuid[])', :'sf', :'a', :'b', :'d'), 'gecersiz_kayit');
select test.hata_bekle('boş liste reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[]::uuid[])', :'sf'), 'gecersiz_kayit');
select test.hata_bekle('liste verilmezse reddedilir', format('select public.sefer_bosaltma_sirala(%L, null)', :'sf'), 'gecersiz_kayit');
select test.hata_bekle('iç içe liste reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[array[%L, %L, %L]]::uuid[])', :'sf', :'a', :'b', :'c'), 'gecersiz_kayit');
select test.hata_bekle('tek yüklü seferde iç içe yinelenen liste reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[array[%L, %L]]::uuid[])', :'sf2', :'d', :'d'), 'gecersiz_kayit');
select test.hata_bekle('olmayan sefer reddedilir', format('select public.sefer_bosaltma_sirala(%L, array[%L]::uuid[])', gen_random_uuid(), :'a'), 'yetki_yok');
select test.hata_bekle('sefer verilmezse reddedilir', format('select public.sefer_bosaltma_sirala(null, array[%L]::uuid[])', :'a'), 'yetki_yok');
select test.esit('reddedilen istek sırayı bozmaz', (select string_agg(bosaltma_sira::text, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '1,2,3');
select test.hata_bekle('boşaltma sırası doğrudan değiştirilemez', 'update public.sefer_yukleri set bosaltma_sira = 9', 'permission denied');

-- Düzenleme: kalan yük sırasını korur, yeni yük sırasız eklenir.
\set ya '{"id":"' :a '","musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04"}'
\set yc '{"id":"' :c '","musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04"}'
select public.sefer_kaydet(:'sf', :'sefer', ('[' || :'yc' || ',' || :'ya' || ',' || :'y' || ']')::jsonb) \g /dev/null
select test.esit('sefer düzenlenince kalan yüklerin boşaltma sırası korunur, yeni yük sırasız eklenir', (select string_agg(coalesce(bosaltma_sira::text, 'boş'), ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '3,1,boş');

select test.giris(:'k1');
select public.sefer_bosaltma_sirala(:'sf2', array[:'d']::uuid[]) \g /dev/null
select test.esit('yönetici de sıra kaydeder', (select bosaltma_sira::text from public.sefer_yukleri where id = :'d'), '1');
select test.giris(:'k3');
select test.hata_bekle('görüntüleyici sıra kaydedemez', format('select public.sefer_bosaltma_sirala(%L, array[%L]::uuid[])', :'sf2', :'d'), 'yetki_yok');
select test.esit('görüntüleyici boşaltma sırasını okur', (select bosaltma_sira::text from public.sefer_yukleri where id = :'d'), '1');
select test.giris(:'k4');
select test.hata_bekle('başka firma bu seferin sırasını değiştiremez', format('select public.sefer_bosaltma_sirala(%L, array[%L]::uuid[])', :'sf2', :'d'), 'yetki_yok');
select test.anonim();
select test.hata_bekle('girişsiz: sıra kaydedilemez', format('select public.sefer_bosaltma_sirala(%L, array[%L]::uuid[])', :'sf2', :'d'), 'permission denied');

-- Silinmiş sefer
select test.giris(:'k2');
update public.seferler set silindi_at = now() where id = :'sf2';
select test.hata_bekle('silinmiş seferin sırası değiştirilemez', format('select public.sefer_bosaltma_sirala(%L, array[%L]::uuid[])', :'sf2', :'d'), 'gecersiz_kayit');
select test.sahip();
select test.hata_bekle('boşaltma sırası 40''ı geçemez', format('update public.sefer_yukleri set bosaltma_sira = 41 where id = %L', :'d'), 'check');
select test.hata_bekle('boşaltma sırası sıfır olamaz', format('update public.sefer_yukleri set bosaltma_sira = 0 where id = %L', :'d'), 'check');
select test.esit('eski yüklere dokunulmadı', (select count(*) from public.sefer_yukleri where bosaltma_sira is null)::text, (:onceki_yuk + 1)::text);
