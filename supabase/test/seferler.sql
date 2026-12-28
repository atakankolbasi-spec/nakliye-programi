-- Sefer kurallarının testleri: firma ayrımı, roller, numara, yükler, salt okunur firma.
\set u1 b1000000-0000-0000-0000-000000000001
\set u2 b1000000-0000-0000-0000-000000000002
\set u3 b1000000-0000-0000-0000-000000000003
\set v1 b2000000-0000-0000-0000-000000000001
\set z1 b3000000-0000-0000-0000-000000000009
\set fs b1000000-0000-0000-0000-0000000000ff
\set ft b2000000-0000-0000-0000-0000000000ff
select test.sahip();
insert into auth.users (id, email) values
  (:'u1', 'sena@sahin.test'), (:'u2', 'selim@sahin.test'), (:'u3', 'suna@sahin.test'), (:'v1', 'tuna@toros.test'), (:'z1', 'zafer@yok.test');
insert into public.firmalar (id, ad) values (:'fs', 'Şahin Nakliyat'), (:'ft', 'Toros Lojistik');
insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values
  (:'fs', :'u1', 'yonetici', 'Sena Şahin', 'sena@sahin.test'),
  (:'fs', :'u2', 'operasyon', 'Selim Şahin', 'selim@sahin.test'),
  (:'fs', :'u3', 'goruntuleyici', 'Suna Şahin', 'suna@sahin.test'),
  (:'ft', :'v1', 'yonetici', 'Tuna Toros', 'tuna@toros.test');

-- Hazırlık: iki firmanın carileri, araçları, sürücüleri
select test.giris(:'u1');
insert into public.cariler (tur, unvan) values ('musteri', 'Ege Tekstil A.Ş.') returning id as m1 \gset
insert into public.cariler (tur, unvan) values ('musteri', 'Anadolu Seramik') returning id as m2 \gset
insert into public.cariler (tur, unvan) values ('tedarikci', 'Öz-Yol Nakliyat') returning id as t1 \gset
insert into public.araclar (tur, plaka) values ('cekici', '06 SHN 723') returning id as c1 \gset
insert into public.araclar (tur, plaka) values ('dorse', '06 SHN 724') returning id as d1 \gset
insert into public.suruculer (ad) values ('Emre Arslan') returning id as s1 \gset
select test.giris(:'v1');
insert into public.cariler (tur, unvan) values ('musteri', 'Toros Müşterisi') returning id as tm \gset
insert into public.araclar (tur, plaka) values ('cekici', '33 TRS 01') returning id as tc \gset
insert into public.suruculer (ad) values ('Toros Sürücüsü') returning id as ts \gset

\set sefer1 '{"tur":"yurtdisi","durum":"planlandi","para_birimi":"EUR","kur":36.5,"km":3100,"arac_kaynak":"ozmal","cekici_id":"' :c1 '","dorse_id":"' :d1 '","surucu_id":"' :s1 '","masraf_yakit":900,"masraf_yol":350,"masraf_surucu":400,"masraf_diger":0,"notlar":"Kapıkule çıkışlı"}'
\set yuk1 '{"musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04","navlun":2650,"vade_gun":45,"palet":14,"kg":9000,"m3":16.8,"ldm":5.6,"gonderici":"Ege Tekstil A.Ş.","alici":"Holland Textiles BV","mal_cinsi":"Kumaş"}'
\set yuk2 '{"musteri_id":"' :m2 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04","navlun":2200,"palet":10,"kg":7000,"m3":12,"ldm":4}'
\set yukler12 '[' :yuk1 ',' :yuk2 ']'

-- 1. Girişsiz ve firmasız kişi
select test.anonim();
select test.hata_bekle('girişsiz: seferler okunamaz', 'select count(*) from public.seferler');
select test.hata_bekle('girişsiz: yükler okunamaz', 'select count(*) from public.sefer_yukleri');
select test.hata_bekle('girişsiz: sefer kaydedilemez', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', :'yukler12'), 'permission denied');
select test.giris(:'z1');
select test.esit('firmasız kişi sefer görmez', (select count(*) from public.seferler)::text, '0');
select test.hata_bekle('firmasız kişi sefer kaydedemez', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', :'yukler12'), 'yetki_yok');

-- 2. Yönetici ve operasyon kaydeder; numara firmaya özel ilerler
select test.giris(:'u1');
select public.sefer_kaydet(null, :'sefer1', :'yukler12') as sf1 \gset
select test.esit('yönetici sefer açar; firma kendiliğinden atanır', (select firma_id::text from public.seferler where id = :'sf1'), :'fs');
select test.esit('ilk sefer numarası SF-1001', (select no from public.seferler where id = :'sf1'), 'SF-1001');
select test.esit('iki yük kaydedilir', (select count(*) from public.sefer_yukleri where sefer_id = :'sf1')::text, '2');
select test.esit('yükler sırayla numaralanır', (select string_agg(sira::text, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf1'), '1,2');
select test.esit('yükün ölçüleri saklanır', (select palet || '|' || kg || '|' || m3 || '|' || ldm || '|' || vade_gun from public.sefer_yukleri where sefer_id = :'sf1' and sira = 1), '14|9000.00|16.80|5.60|45');
select test.esit('yazılmayan vade 30 gün olur', (select vade_gun::text from public.sefer_yukleri where sefer_id = :'sf1' and sira = 2), '30');
select test.esit('kur ve masraflar saklanır', (select kur || '|' || masraf_yakit || '|' || masraf_yol || '|' || masraf_surucu from public.seferler where id = :'sf1'), '36.5000|900.00|350.00|400.00');
select test.giris(:'u2');
\set sefer2 '{"tur":"yurtici","arac_kaynak":"tedarikci","tedarikci_id":"' :t1 '","ted_plaka":"35 OZY 35","ted_surucu":"Hasan Çelik","alis_navlunu":30000,"cekici_id":"' :c1 '"}'
\set yuk3 '{"musteri_id":"' :m1 '","yukleme_yeri":"İzmir","yukleme_tarihi":"2026-12-29","teslim_yeri":"Ankara","teslim_tarihi":"2026-12-30","navlun":41500}'
select public.sefer_kaydet(null, :'sefer2', ('[' || :'yuk3' || ']')::jsonb) as sf2 \gset
select test.esit('operasyon tedarikçi araçlı sefer açar; numara ilerler', (select no from public.seferler where id = :'sf2'), 'SF-1002');
select test.esit('tedarikçi seferinde öz mal araç alanları boş kalır', (select coalesce(cekici_id::text, 'yok') || '|' || ted_plaka || '|' || alis_navlunu from public.seferler where id = :'sf2'), 'yok|35 OZY 35|30000.00');
select test.esit('TL seferde kur 1', (select kur::text || para_birimi::text from public.seferler where id = :'sf2'), '1.0000TRY');
select test.giris(:'u3');
select test.esit('görüntüleyici seferleri görür', (select count(*) from public.seferler)::text, '2');
select test.esit('görüntüleyici yükleri görür', (select count(*) from public.sefer_yukleri)::text, '3');
select test.hata_bekle('görüntüleyici sefer açamaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', :'yukler12'), 'yetki_yok');
select test.hata_bekle('görüntüleyici sefer değiştiremez', format('select public.sefer_kaydet(%L, %L, %L)', :'sf1', :'sefer1', :'yukler12'), 'yetki_yok');
with g as (update public.seferler set durum = 'yolda' where id = :'sf1' returning 1)
  select test.esit('görüntüleyici durum değiştiremez', (select count(*) from g)::text, '0');
with g as (update public.seferler set silindi_at = now() where id = :'sf1' returning 1)
  select test.esit('görüntüleyici sefer silemez', (select count(*) from g)::text, '0');

-- 3. Doğrudan yazma kapalı
select test.giris(:'u1');
select test.hata_bekle('sefer doğrudan eklenemez', format($$insert into public.seferler (firma_id, sira, tur) values (%L, 9, 'yurtici')$$, :'fs'), 'permission denied');
select test.hata_bekle('yük doğrudan eklenemez', format($$insert into public.sefer_yukleri (firma_id, sefer_id, sira, musteri_id, yukleme_yeri, yukleme_tarihi, teslim_yeri, teslim_tarihi) values (%L, %L, 3, %L, 'Bursa', '2026-12-28', 'Konya', '2026-12-29')$$, :'fs', :'sf1', :'m1'), 'permission denied');
select test.hata_bekle('yük doğrudan değiştirilemez', format($$update public.sefer_yukleri set navlun = 1 where sefer_id = %L$$, :'sf1'), 'permission denied');
select test.hata_bekle('sefer doğrudan silinemez', format('delete from public.seferler where id = %L', :'sf1'), 'permission denied');
select test.hata_bekle('yük doğrudan silinemez', format('delete from public.sefer_yukleri where sefer_id = %L', :'sf1'), 'permission denied');
select test.hata_bekle('navlun dışı alan doğrudan değişmez (kur)', format('update public.seferler set kur = 99 where id = %L', :'sf1'), 'permission denied');
select test.hata_bekle('sefer numarası değiştirilemez', format('update public.seferler set sira = 5 where id = %L', :'sf1'), 'permission denied');
select test.hata_bekle('sayaç okunamaz', 'select count(*) from public.sefer_sayaclari', 'permission denied');

-- 4. Durum, silme, geri alma
update public.seferler set durum = 'yolda' where id = :'sf1';
select test.esit('yönetici durumu değiştirir', (select durum::text from public.seferler where id = :'sf1'), 'yolda');
select test.hata_bekle('tanımsız durum reddedilir', format($$update public.seferler set durum = 'ucuyor' where id = %L$$, :'sf1'), 'invalid input value');
update public.seferler set silindi_at = now() where id = :'sf2';
select test.esit('silinen sefer kaybolmaz', (select (silindi_at is not null)::text from public.seferler where id = :'sf2'), 'true');
select test.hata_bekle('silinmiş sefer değiştirilemez', format('select public.sefer_kaydet(%L, %L, %L)', :'sf2', :'sefer2', '[' || :'yuk3' || ']'), 'gecersiz_kayit');
update public.seferler set silindi_at = null where id = :'sf2';
select test.esit('silinen sefer geri alınır', (select (silindi_at is null)::text from public.seferler where id = :'sf2'), 'true');

-- 5. Güncelleme: yük eklenir, değişir, çıkarılır; numara değişmez
select id as y1 from public.sefer_yukleri where sefer_id = :'sf1' and sira = 1 \gset
select id as y2 from public.sefer_yukleri where sefer_id = :'sf1' and sira = 2 \gset
\set yuk1b '{"id":"' :y1 '","musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-05","navlun":2800,"palet":15}'
\set yuk4 '{"musteri_id":"' :m2 '","yukleme_yeri":"Bolu","yukleme_tarihi":"2026-12-28","teslim_yeri":"Köln","teslim_tarihi":"2027-01-03","navlun":900,"palet":4}'
select test.giris(:'u2');
select test.esit('güncelleme aynı kimliği döndürür', public.sefer_kaydet(:'sf1', :'sefer1', ('[' || :'yuk4' || ',' || :'yuk1b' || ']')::jsonb)::text, :'sf1');
select test.esit('güncellemede numara değişmez', (select no from public.seferler where id = :'sf1'), 'SF-1001');
select test.esit('listede olmayan yük çıkarılır, yenisi eklenir', (select count(*) || '|' || (select count(*) from public.sefer_yukleri where id = :'y2') from public.sefer_yukleri where sefer_id = :'sf1'), '2|0');
select test.esit('kimliği gelen yük yerinde güncellenir', (select navlun || '|' || palet || '|' || sira || '|' || teslim_tarihi from public.sefer_yukleri where id = :'y1'), '2800.00|15|2|2027-01-05');
select test.esit('yeni yük başa geçer', (select yukleme_yeri from public.sefer_yukleri where sefer_id = :'sf1' and sira = 1), 'Bolu');
select test.esit('güncelleme durumu yazılana çeker', (select durum::text from public.seferler where id = :'sf1'), 'planlandi');
select public.sefer_kaydet(null, :'sefer1', :'yukler12') as sf3 \gset
select test.esit('sonraki sefer SF-1003', (select no from public.seferler where id = :'sf3'), 'SF-1003');

-- 6. Geçersiz kayıtlar
select test.hata_bekle('yüksüz sefer olmaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '[]'), 'gecersiz_kayit');
select test.hata_bekle('yük listesi dizi olmalı', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '{}'), 'gecersiz_kayit');
select test.hata_bekle('çekicisiz öz mal sefer olmaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","arac_kaynak":"ozmal","surucu_id":"' || :'s1' || '"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('sürücüsüz öz mal sefer olmaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","arac_kaynak":"ozmal","cekici_id":"' || :'c1' || '"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('çekici yerine dorse seçilemez', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","cekici_id":"' || :'d1' || '","surucu_id":"' || :'s1' || '"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('tedarikçisiz tedarikçi seferi olmaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","arac_kaynak":"tedarikci","ted_plaka":"35 X 1"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('plakasız tedarikçi seferi olmaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","arac_kaynak":"tedarikci","tedarikci_id":"' || :'t1' || '"}', :'yukler12'), 'violates check');
select test.hata_bekle('teslim yüklemeden önce olamaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '[{"musteri_id":"' || :'m1' || '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Konya","teslim_tarihi":"2026-12-27"}]'), 'violates check');
select test.hata_bekle('eksi navlun olmaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '[{"musteri_id":"' || :'m1' || '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Konya","teslim_tarihi":"2026-12-28","navlun":-5}]'), 'violates check');
select test.hata_bekle('yükleme yeri boş olamaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '[{"musteri_id":"' || :'m1' || '","yukleme_yeri":" ","yukleme_tarihi":"2026-12-28","teslim_yeri":"Konya","teslim_tarihi":"2026-12-28"}]'), 'violates check');
select test.hata_bekle('sıfır kur olmaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtdisi","para_birimi":"EUR","kur":0,"cekici_id":"' || :'c1' || '","surucu_id":"' || :'s1' || '"}', :'yukler12'), 'violates check');
select test.hata_bekle('TL seferde kur 1 dışında olamaz', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","para_birimi":"TRY","kur":2,"cekici_id":"' || :'c1' || '","surucu_id":"' || :'s1' || '"}', :'yukler12'), 'violates check');
select test.esit('reddedilen kayıtlar iz bırakmaz (sefer sayısı)', (select count(*) from public.seferler)::text, '3');
select public.sefer_kaydet(null, :'sefer1', :'yukler12') as sf4 \gset
select test.esit('reddedilen kayıtlar numara harcamaz', (select no from public.seferler where id = :'sf4'), 'SF-1004');

-- 7. Firma ayrımı
select test.hata_bekle('başka firmanın çekicisi seçilemez', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","cekici_id":"' || :'tc' || '","surucu_id":"' || :'s1' || '"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('başka firmanın sürücüsü seçilemez', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","cekici_id":"' || :'c1' || '","surucu_id":"' || :'ts' || '"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('başka firmanın carisi tedarikçi seçilemez', format('select public.sefer_kaydet(null, %L, %L)', '{"tur":"yurtici","arac_kaynak":"tedarikci","tedarikci_id":"' || :'tm' || '","ted_plaka":"35 X 1"}', :'yukler12'), 'gecersiz_kayit');
select test.hata_bekle('başka firmanın carisi müşteri seçilemez', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', '[{"musteri_id":"' || :'tm' || '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Konya","teslim_tarihi":"2026-12-28"}]'), 'gecersiz_kayit');
select test.giris(:'v1');
select test.esit('diğer firma bu seferleri görmez', (select count(*) from public.seferler)::text, '0');
select test.esit('diğer firma bu yükleri görmez', (select count(*) from public.sefer_yukleri)::text, '0');
select test.hata_bekle('diğer firma bu seferi değiştiremez', format('select public.sefer_kaydet(%L, %L, %L)', :'sf1', '{"tur":"yurtici","cekici_id":"' || :'tc' || '","surucu_id":"' || :'ts' || '"}', '[{"musteri_id":"' || :'tm' || '","yukleme_yeri":"Adana","yukleme_tarihi":"2026-12-28","teslim_yeri":"Mersin","teslim_tarihi":"2026-12-28"}]'), 'yetki_yok');
with g as (update public.seferler set durum = 'iptal' where id = :'sf1' returning 1)
  select test.esit('diğer firma bu seferin durumunu değiştiremez', (select count(*) from g)::text, '0');
\set tsefer '{"tur":"yurtici","cekici_id":"' :tc '","surucu_id":"' :ts '"}'
\set tyuk '{"musteri_id":"' :tm '","yukleme_yeri":"Adana","yukleme_tarihi":"2026-12-28","teslim_yeri":"Mersin","teslim_tarihi":"2026-12-28","navlun":12000}'
select public.sefer_kaydet(null, :'tsefer', ('[' || :'tyuk' || ']')::jsonb) as tf1 \gset
select test.esit('her firmanın numarası kendi 1001''inden başlar', (select no from public.seferler where id = :'tf1'), 'SF-1001');
select test.hata_bekle('başka seferin yükü bu sefere taşınamaz', format('select public.sefer_kaydet(%L, %L, %L)', :'tf1', :'tsefer', '[{"id":"' || :'y1' || '","musteri_id":"' || :'tm' || '","yukleme_yeri":"Adana","yukleme_tarihi":"2026-12-28","teslim_yeri":"Mersin","teslim_tarihi":"2026-12-28"}]'), 'gecersiz_kayit');
select test.giris(:'u1');
select test.esit('saldırı denemesi yükü değiştirmedi', (select yukleme_yeri from public.sefer_yukleri where id = :'y1'), 'Ankara');

-- 8. Deneme süresi biten ya da durdurulan firma okur ama yazamaz
select test.sahip();
update public.firmalar set deneme_bitis = public.bugun() - 1 where id = :'fs';
select test.giris(:'u1');
select test.esit('denemesi biten firma seferlerini görür', (select count(*) from public.seferler)::text, '4');
select test.hata_bekle('denemesi biten firma sefer açamaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', :'yukler12'), 'yetki_yok');
select test.hata_bekle('denemesi biten firma sefer değiştiremez', format('select public.sefer_kaydet(%L, %L, %L)', :'sf1', :'sefer1', :'yukler12'), 'yetki_yok');
with g as (update public.seferler set durum = 'kapandi' where id = :'sf1' returning 1)
  select test.esit('denemesi biten firma durum değiştiremez', (select count(*) from g)::text, '0');
select test.giris(:'v1');
select test.esit('bir firmanın süresi bitince diğeri etkilenmez', public.sefer_kaydet(:'tf1', :'tsefer', ('[' || :'tyuk' || ']')::jsonb)::text, :'tf1');
select test.sahip();
update public.firmalar set durum = 'durduruldu', deneme_bitis = public.bugun() + 5 where id = :'fs';
select test.giris(:'u2');
select test.hata_bekle('durdurulan firma sefer açamaz', format('select public.sefer_kaydet(null, %L, %L)', :'sefer1', :'yukler12'), 'yetki_yok');
select test.sahip();
update public.firmalar set durum = 'etkin' where id = :'fs';
select test.giris(:'u2');
select public.sefer_kaydet(null, :'sefer1', :'yukler12') as sf5 \gset
select test.esit('etkin firma yeniden sefer açar', (select no from public.seferler where id = :'sf5'), 'SF-1005');

select test.sahip();
