-- Cari kurallarının testleri: firma ayrımı, roller, salt okunur firma, alan sınırları.
\set e1 e0000000-0000-0000-0000-000000000001
\set e2 e0000000-0000-0000-0000-000000000002
\set e3 e0000000-0000-0000-0000-000000000003
\set f1 f0000000-0000-0000-0000-000000000001
\set g1 f0000000-0000-0000-0000-000000000009
\set fe e0000000-0000-0000-0000-0000000000ff
\set ff f0000000-0000-0000-0000-0000000000ff
select test.sahip();
insert into auth.users (id, email) values
  (:'e1', 'esra@efe.test'), (:'e2', 'emre@efe.test'), (:'e3', 'eda@efe.test'), (:'f1', 'fatih@firat.test'), (:'g1', 'gul@yok.test');
insert into public.firmalar (id, ad) values (:'fe', 'Efe Nakliyat'), (:'ff', 'Fırat Lojistik');
insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values
  (:'fe', :'e1', 'yonetici', 'Esra Efe', 'esra@efe.test'),
  (:'fe', :'e2', 'operasyon', 'Emre Efe', 'emre@efe.test'),
  (:'fe', :'e3', 'goruntuleyici', 'Eda Efe', 'eda@efe.test'),
  (:'ff', :'f1', 'yonetici', 'Fatih Fırat', 'fatih@firat.test');

-- 1. Giriş yapmamış ve firmasız kişi
select test.anonim();
select test.hata_bekle('girişsiz: cariler okunamaz', 'select count(*) from public.cariler');
select test.hata_bekle('girişsiz: cari eklenemez', $$insert into public.cariler (tur, unvan) values ('musteri', 'Sahte Cari')$$);
select test.giris(:'g1');
select test.esit('firmasız kişi cari görmez', (select count(*) from public.cariler)::text, '0');
select test.hata_bekle('firmasız kişi cari ekleyemez', $$insert into public.cariler (tur, unvan) values ('musteri', 'Sahte Cari')$$);

-- 2. Yönetici ve operasyon yazar, görüntüleyici yalnızca okur
select test.giris(:'e1');
insert into public.cariler (tur, unvan, kisa_ad, vade_gun, adresler)
  values ('musteri', 'Aras Tekstil San. A.Ş.', 'Aras Tekstil', 45, '[{"baslik":"Fabrika","sehir":"Bursa","adres":"OSB 3. Cad."}]')
  returning id as c1 \gset
select test.esit('yönetici cari ekler; firma kendiliğinden atanır', (select firma_id::text from public.cariler where id = :'c1'), :'fe');
select test.hata_bekle('firma elle seçilemez', format($$insert into public.cariler (firma_id, tur, unvan) values (%L, 'musteri', 'Başka Firmaya Cari')$$, :'ff'), 'permission denied');
select test.giris(:'e2');
insert into public.cariler (tur, unvan) values ('tedarikci', 'Öz-Yol Nakliyat Ltd. Şti.') returning id as c2 \gset
select test.esit('operasyon cari ekler', (select count(*) from public.cariler)::text, '2');
update public.cariler set vade_gun = 60 where id = :'c1';
select test.esit('operasyon cari günceller', (select vade_gun::text from public.cariler where id = :'c1'), '60');
select test.giris(:'e3');
select test.esit('görüntüleyici carileri görür', (select count(*) from public.cariler)::text, '2');
select test.hata_bekle('görüntüleyici cari ekleyemez', $$insert into public.cariler (tur, unvan) values ('musteri', 'Yetkisiz Cari')$$, 'row-level security');
with g as (update public.cariler set vade_gun = 1 where id = :'c1' returning 1)
  select test.esit('görüntüleyici cari güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.cariler set silindi_at = now() where id = :'c1' returning 1)
  select test.esit('görüntüleyici cari silemez', (select count(*) from g)::text, '0');

-- 3. Firma ayrımı
select test.giris(:'f1');
select test.esit('başka firma carileri görmez', (select count(*) from public.cariler)::text, '0');
with g as (update public.cariler set unvan = 'Ele Geçirildi' where id = :'c1' returning 1)
  select test.esit('başka firma cariyi güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.cariler set silindi_at = now() where id = :'c1' returning 1)
  select test.esit('başka firma cariyi silemez', (select count(*) from g)::text, '0');
insert into public.cariler (tur, unvan) values ('musteri', 'Fırat Müşterisi A.Ş.');
select test.esit('başka firma kendi carisini ekler', (select string_agg(unvan, ',') from public.cariler), 'Fırat Müşterisi A.Ş.');
select test.giris(:'e1');
select test.esit('ilk firma yalnızca kendi carilerini görür', (select count(*) from public.cariler)::text, '2');
select test.esit('cari el değiştirmedi', (select unvan from public.cariler where id = :'c1'), 'Aras Tekstil San. A.Ş.');

-- 4. Değiştirilemeyen alanlar, silme
select test.hata_bekle('cari başka firmaya taşınamaz', format('update public.cariler set firma_id = %L where id = %L', :'ff', :'c1'), 'permission denied');
select test.hata_bekle('kayıt tarihi değiştirilemez', format($$update public.cariler set olusturuldu = now() - interval '1 year' where id = %L$$, :'c1'), 'permission denied');
select test.hata_bekle('cari kalıcı silinemez', format('delete from public.cariler where id = %L', :'c1'), 'permission denied');
update public.cariler set silindi_at = now() where id = :'c2';
select test.esit('cari silindi olarak işaretlenir', (select (silindi_at is not null)::text from public.cariler where id = :'c2'), 'true');
update public.cariler set silindi_at = null where id = :'c2';
select test.esit('silinen cari geri alınır', (select (silindi_at is null)::text from public.cariler where id = :'c2'), 'true');
select test.sahip();
update public.cariler set guncellendi = now() - interval '1 day' where id = :'c1';
select test.giris(:'e1');
update public.cariler set yetkili = 'Kemal Aras' where id = :'c1';
select test.esit('güncelleme zamanı kendiliğinden yazılır', (select (guncellendi > now() - interval '1 minute')::text from public.cariler where id = :'c1'), 'true');

-- 5. Alan sınırları
select test.hata_bekle('kısa ünvan reddedilir', $$insert into public.cariler (tur, unvan) values ('musteri', 'A')$$);
select test.hata_bekle('kırpılmamış ünvan reddedilir', $$insert into public.cariler (tur, unvan) values ('musteri', '  Boşluklu Ünvan ')$$);
select test.hata_bekle('çok uzun ünvan reddedilir', format($$insert into public.cariler (tur, unvan) values ('musteri', %L)$$, repeat('a', 201)));
select test.hata_bekle('bilinmeyen tür reddedilir', $$insert into public.cariler (tur, unvan) values ('diger', 'Tür Denemesi')$$);
select test.hata_bekle('eksi vade reddedilir', $$insert into public.cariler (tur, unvan, vade_gun) values ('musteri', 'Vade Denemesi', -1)$$);
select test.hata_bekle('365 günü aşan vade reddedilir', $$insert into public.cariler (tur, unvan, vade_gun) values ('musteri', 'Vade Denemesi', 366)$$);
select test.hata_bekle('adresler liste olmalı', $$insert into public.cariler (tur, unvan, adresler) values ('musteri', 'Adres Denemesi', '{"a":1}')$$);
select test.hata_bekle('20 adresten fazlası reddedilir', format($$insert into public.cariler (tur, unvan, adresler) values ('musteri', 'Adres Denemesi', %L)$$,
  (select jsonb_agg(jsonb_build_object('baslik', 'Depo', 'sehir', 'Bursa', 'adres', 'x')) from generate_series(1, 21))));
select test.hata_bekle('çok uzun not reddedilir', format($$insert into public.cariler (tur, unvan, notlar) values ('musteri', 'Not Denemesi', %L)$$, repeat('n', 1001)));
select test.esit('reddedilen kayıtlar eklenmedi', (select count(*) from public.cariler)::text, '2');

-- 6. Salt okunur firma: okur, yazamaz
select test.sahip();
update public.firmalar set deneme_bitis = public.bugun() - 1 where id = :'fe';
select test.giris(:'e1');
select test.esit('denemesi biten firma carilerini görür', (select count(*) from public.cariler)::text, '2');
select test.hata_bekle('denemesi biten firma cari ekleyemez', $$insert into public.cariler (tur, unvan) values ('musteri', 'Geç Kalan Cari')$$, 'row-level security');
with g as (update public.cariler set vade_gun = 5 where id = :'c1' returning 1)
  select test.esit('denemesi biten firma cari güncelleyemez', (select count(*) from g)::text, '0');
select test.giris(:'f1');
insert into public.cariler (tur, unvan) values ('ikisi', 'Kuzey Lojistik A.Ş.');
select test.esit('bir firmanın süresi bitince diğeri etkilenmez', (select count(*) from public.cariler)::text, '2');
select test.sahip();
update public.firmalar set durum = 'durduruldu', deneme_bitis = public.bugun() + 5 where id = :'fe';
select test.giris(:'e2');
select test.hata_bekle('durdurulan firma cari ekleyemez', $$insert into public.cariler (tur, unvan) values ('musteri', 'Durdurulan Cari')$$, 'row-level security');
select test.sahip();
update public.firmalar set durum = 'etkin' where id = :'fe';
select test.giris(:'e2');
insert into public.cariler (tur, unvan) values ('musteri', 'Etkin Firma Carisi');
select test.esit('etkin firma yeniden yazar', (select count(*) from public.cariler)::text, '3');

select test.sahip();
