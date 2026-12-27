-- Filo ve sürücü kurallarının testleri: firma ayrımı, roller, plaka tekliği, kimlik gizliliği, salt okunur firma.
\set h1 a1000000-0000-0000-0000-000000000001
\set h2 a1000000-0000-0000-0000-000000000002
\set h3 a1000000-0000-0000-0000-000000000003
\set k1 a2000000-0000-0000-0000-000000000001
\set z1 a3000000-0000-0000-0000-000000000009
\set fh a1000000-0000-0000-0000-0000000000ff
\set fk a2000000-0000-0000-0000-0000000000ff
select test.sahip();
insert into auth.users (id, email) values
  (:'h1', 'hale@hazar.test'), (:'h2', 'hakan@hazar.test'), (:'h3', 'hande@hazar.test'), (:'k1', 'kaan@kartal.test'), (:'z1', 'zeki@yok.test');
insert into public.firmalar (id, ad) values (:'fh', 'Hazar Nakliyat'), (:'fk', 'Kartal Lojistik');
insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values
  (:'fh', :'h1', 'yonetici', 'Hale Hazar', 'hale@hazar.test'),
  (:'fh', :'h2', 'operasyon', 'Hakan Hazar', 'hakan@hazar.test'),
  (:'fh', :'h3', 'goruntuleyici', 'Hande Hazar', 'hande@hazar.test'),
  (:'fk', :'k1', 'yonetici', 'Kaan Kartal', 'kaan@kartal.test');

-- 1. Girişsiz ve firmasız kişi
select test.anonim();
select test.hata_bekle('girişsiz: araçlar okunamaz', 'select count(*) from public.araclar');
select test.hata_bekle('girişsiz: sürücüler okunamaz', 'select count(*) from public.suruculer');
select test.hata_bekle('girişsiz: araç eklenemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34 SHT 01')$$);
select test.hata_bekle('girişsiz: sürücü eklenemez', $$insert into public.suruculer (ad) values ('Sahte Sürücü')$$);
select test.hata_bekle('girişsiz: kimlik işlevi çağrılamaz', 'select count(*) from public.surucu_kimlikleri()', 'permission denied');
select test.giris(:'z1');
select test.esit('firmasız kişi araç görmez', (select count(*) from public.araclar)::text, '0');
select test.esit('firmasız kişi sürücü görmez', (select count(*) from public.suruculer)::text, '0');
select test.hata_bekle('firmasız kişi araç ekleyemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34 SHT 01')$$);
select test.hata_bekle('firmasız kişi sürücü ekleyemez', $$insert into public.suruculer (ad) values ('Sahte Sürücü')$$);
select test.esit('firmasız kişi kimlik göremez', (select count(*) from public.surucu_kimlikleri())::text, '0');

-- 2. Yönetici ve operasyon yazar, görüntüleyici yalnızca okur
select test.giris(:'h1');
insert into public.araclar (tur, plaka, marka, model, model_yili) values ('cekici', '34 HZR 101', 'Volvo', 'FH 460', 2021) returning id as a1 \gset
select test.esit('yönetici araç ekler; firma kendiliğinden atanır', (select firma_id::text from public.araclar where id = :'a1'), :'fh');
select test.esit('yeni araç müsait başlar', (select durum::text from public.araclar where id = :'a1'), 'musait');
select test.esit('plakanın düz hali hesaplanır', (select plaka_duz from public.araclar where id = :'a1'), '34HZR101');
select test.hata_bekle('araçta firma elle seçilemez', format($$insert into public.araclar (firma_id, tur, plaka) values (%L, 'cekici', '34 BSK 01')$$, :'fk'), 'permission denied');
insert into public.suruculer (ad, telefon, tc_no, ehliyet_no) values ('Hasan Çelik', '0532 555 01 44', '10000000146', 'E-445566') returning id as s1 \gset
select test.esit('yönetici sürücü ekler; firma kendiliğinden atanır', (select firma_id::text from public.suruculer where id = :'s1'), :'fh');
select test.hata_bekle('sürücüde firma elle seçilemez', format($$insert into public.suruculer (firma_id, ad) values (%L, 'Başka Firma Sürücüsü')$$, :'fk'), 'permission denied');
select test.giris(:'h2');
insert into public.araclar (tur, plaka, dorse_tipi) values ('dorse', '34 HZR 202', 'Tenteli') returning id as a2 \gset
insert into public.suruculer (ad) values ('Halil Demir') returning id as s2 \gset
select test.esit('operasyon araç ekler', (select count(*) from public.araclar)::text, '2');
select test.esit('operasyon sürücü ekler', (select count(*) from public.suruculer)::text, '2');
update public.araclar set durum = 'bakimda' where id = :'a1';
select test.esit('operasyon aracı bakıma alır', (select durum::text from public.araclar where id = :'a1'), 'bakimda');
update public.suruculer set telefon = '0533 555 01 45' where id = :'s2';
select test.esit('operasyon sürücü günceller', (select telefon from public.suruculer where id = :'s2'), '0533 555 01 45');
select test.giris(:'h3');
select test.esit('görüntüleyici araçları görür', (select count(*) from public.araclar)::text, '2');
select test.esit('görüntüleyici sürücüleri görür', (select count(*) from public.suruculer)::text, '2');
select test.hata_bekle('görüntüleyici araç ekleyemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34 YTK 01')$$, 'row-level security');
select test.hata_bekle('görüntüleyici sürücü ekleyemez', $$insert into public.suruculer (ad) values ('Yetkisiz Sürücü')$$, 'row-level security');
with g as (update public.araclar set durum = 'musait' where id = :'a1' returning 1)
  select test.esit('görüntüleyici araç güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.araclar set silindi_at = now() where id = :'a1' returning 1)
  select test.esit('görüntüleyici araç silemez', (select count(*) from g)::text, '0');
with g as (update public.suruculer set ad = 'Değişti' where id = :'s1' returning 1)
  select test.esit('görüntüleyici sürücü güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.suruculer set silindi_at = now() where id = :'s1' returning 1)
  select test.esit('görüntüleyici sürücü silemez', (select count(*) from g)::text, '0');

-- 3. Sürücü kimlik bilgileri
select test.hata_bekle('görüntüleyici TC noyu doğrudan okuyamaz', 'select tc_no from public.suruculer', 'permission denied');
select test.hata_bekle('görüntüleyici ehliyet noyu doğrudan okuyamaz', 'select ehliyet_no from public.suruculer', 'permission denied');
select test.hata_bekle('görüntüleyici yıldızla da okuyamaz', 'select * from public.suruculer', 'permission denied');
select test.hata_bekle('görüntüleyici kimliğe göre süzemez', $$select id from public.suruculer where tc_no = '10000000146'$$, 'permission denied');
select test.hata_bekle('görüntüleyici kimliğe göre sıralayamaz', 'select id from public.suruculer order by tc_no', 'permission denied');
select test.esit('görüntüleyici kimlik işlevinden boş liste alır', (select count(*) from public.surucu_kimlikleri())::text, '0');
select test.giris(:'h1');
select test.hata_bekle('yönetici de TC noyu doğrudan okuyamaz', 'select tc_no from public.suruculer', 'permission denied');
select test.esit('yönetici kimliği işlevle görür', (select tc_no || '/' || ehliyet_no from public.surucu_kimlikleri() where id = :'s1'), '10000000146/E-445566');
select test.giris(:'h2');
select test.esit('operasyon kimliği işlevle görür', (select count(*) from public.surucu_kimlikleri())::text, '2');
select test.hata_bekle('yazan kişi kimliği yazarken geri okuyamaz', format($$update public.suruculer set telefon = telefon where id = %L returning tc_no$$, :'s1'), 'permission denied');
select test.hata_bekle('yazan kişi eklerken kimliği geri okuyamaz', $$insert into public.suruculer (ad, tc_no) values ('Geri Okuma', '10000000146') returning tc_no$$, 'permission denied');
select test.hata_bekle('kimlik başka alana kopyalanamaz', format('update public.suruculer set notlar = tc_no where id = %L', :'s1'), 'permission denied');
update public.suruculer set tc_no = '10000000078' where id = :'s2';
select test.esit('operasyon kimlik bilgisini yazar', (select tc_no from public.surucu_kimlikleri() where id = :'s2'), '10000000078');

-- 4. Firma ayrımı
select test.giris(:'k1');
select test.esit('başka firma araçları görmez', (select count(*) from public.araclar)::text, '0');
select test.esit('başka firma sürücüleri görmez', (select count(*) from public.suruculer)::text, '0');
select test.esit('başka firma kimlikleri görmez', (select count(*) from public.surucu_kimlikleri())::text, '0');
with g as (update public.araclar set plaka = '06 ELE 06' where id = :'a1' returning 1)
  select test.esit('başka firma aracı güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.araclar set silindi_at = now() where id = :'a1' returning 1)
  select test.esit('başka firma aracı silemez', (select count(*) from g)::text, '0');
with g as (update public.suruculer set ad = 'Ele Geçirildi', tc_no = '1' where id = :'s1' returning 1)
  select test.esit('başka firma sürücüyü güncelleyemez', (select count(*) from g)::text, '0');
insert into public.araclar (tur, plaka) values ('cekici', '34 HZR 101');
select test.esit('aynı plaka başka firmada kullanılabilir', (select count(*) from public.araclar)::text, '1');
insert into public.suruculer (ad, tc_no) values ('Kerem Kartal', '10000000910');
select test.esit('başka firma yalnızca kendi kimliklerini görür', (select string_agg(tc_no, ',') from public.surucu_kimlikleri()), '10000000910');
select test.giris(:'h1');
select test.esit('ilk firma yalnızca kendi araçlarını görür', (select count(*) from public.araclar)::text, '2');
select test.esit('araç el değiştirmedi', (select plaka from public.araclar where id = :'a1'), '34 HZR 101');
select test.esit('sürücü el değiştirmedi', (select ad from public.suruculer where id = :'s1'), 'Hasan Çelik');
select test.esit('sürücünün kimliği değişmedi', (select tc_no from public.surucu_kimlikleri() where id = :'s1'), '10000000146');

-- 5. Plaka tekliği
select test.hata_bekle('aynı plaka ikinci kez eklenemez', $$insert into public.araclar (tur, plaka) values ('dorse', '34 HZR 101')$$, 'araclar_plaka_tek');
select test.hata_bekle('boşluksuz ve küçük harfli aynı plaka da eklenemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34hzr101')$$, 'araclar_plaka_tek');
select test.hata_bekle('başka aracın plakası verilemez', format($$update public.araclar set plaka = '34-HZR-101' where id = %L$$, :'a2'), 'araclar_plaka_tek');
update public.araclar set silindi_at = now() where id = :'a1';
insert into public.araclar (tur, plaka) values ('cekici', '34 HZR 101') returning id as a3 \gset
select test.esit('silinen aracın plakası yeniden kullanılabilir', (select count(*) from public.araclar where silindi_at is null)::text, '2');
select test.hata_bekle('plakası başkasında olan silinmiş araç geri alınamaz', format('update public.araclar set silindi_at = null where id = %L', :'a1'), 'araclar_plaka_tek');
update public.araclar set silindi_at = now() where id = :'a3';
update public.araclar set silindi_at = null where id = :'a1';
select test.esit('plaka boşalınca silinen araç geri alınır', (select (silindi_at is null)::text from public.araclar where id = :'a1'), 'true');

-- 6. Değiştirilemeyen alanlar, silme
select test.hata_bekle('araç başka firmaya taşınamaz', format('update public.araclar set firma_id = %L where id = %L', :'fk', :'a1'), 'permission denied');
select test.hata_bekle('sürücü başka firmaya taşınamaz', format('update public.suruculer set firma_id = %L where id = %L', :'fk', :'s1'), 'permission denied');
select test.hata_bekle('plakanın düz hali elle yazılamaz', format($$update public.araclar set plaka_duz = 'X' where id = %L$$, :'a1'));
select test.hata_bekle('araç kayıt tarihi değiştirilemez', format('update public.araclar set olusturuldu = now() where id = %L', :'a1'), 'permission denied');
select test.hata_bekle('araç kalıcı silinemez', format('delete from public.araclar where id = %L', :'a1'), 'permission denied');
select test.hata_bekle('sürücü kalıcı silinemez', format('delete from public.suruculer where id = %L', :'s1'), 'permission denied');
update public.suruculer set silindi_at = now() where id = :'s2';
select test.esit('sürücü silindi olarak işaretlenir', (select (silindi_at is not null)::text from public.suruculer where id = :'s2'), 'true');
update public.suruculer set silindi_at = null where id = :'s2';
select test.esit('silinen sürücü geri alınır', (select (silindi_at is null)::text from public.suruculer where id = :'s2'), 'true');
select test.sahip();
update public.araclar set guncellendi = now() - interval '1 day' where id = :'a1';
update public.suruculer set guncellendi = now() - interval '1 day' where id = :'s1';
select test.giris(:'h1');
update public.araclar set marka = 'Volvo' where id = :'a1';
update public.suruculer set notlar = 'Vizesi var' where id = :'s1';
select test.esit('araçta güncelleme zamanı kendiliğinden yazılır', (select (guncellendi > now() - interval '1 minute')::text from public.araclar where id = :'a1'), 'true');
select test.esit('sürücüde güncelleme zamanı kendiliğinden yazılır', (select (guncellendi > now() - interval '1 minute')::text from public.suruculer where id = :'s1'), 'true');

-- 7. Alan sınırları
select test.hata_bekle('tek harfli plaka reddedilir', $$insert into public.araclar (tur, plaka) values ('cekici', 'A')$$);
select test.hata_bekle('yalnızca işaretten oluşan plaka reddedilir', $$insert into public.araclar (tur, plaka) values ('cekici', '- - -')$$);
select test.hata_bekle('kırpılmamış plaka reddedilir', $$insert into public.araclar (tur, plaka) values ('cekici', ' 34 KRP 01 ')$$);
select test.hata_bekle('çok uzun plaka reddedilir', format($$insert into public.araclar (tur, plaka) values ('cekici', %L)$$, repeat('A', 21)));
select test.hata_bekle('bilinmeyen araç türü reddedilir', $$insert into public.araclar (tur, plaka) values ('kamyonet', '34 TUR 01')$$);
select test.hata_bekle('seferde durumu elle yazılamaz', $$insert into public.araclar (tur, plaka, durum) values ('cekici', '34 DRM 01', 'seferde')$$);
select test.hata_bekle('çok eski model yılı reddedilir', $$insert into public.araclar (tur, plaka, model_yili) values ('cekici', '34 YIL 01', 1900)$$);
select test.hata_bekle('çok uzun marka reddedilir', format($$insert into public.araclar (tur, plaka, marka) values ('cekici', '34 MRK 01', %L)$$, repeat('m', 41)));
select test.hata_bekle('araçta çok uzun not reddedilir', format($$insert into public.araclar (tur, plaka, notlar) values ('cekici', '34 NOT 01', %L)$$, repeat('n', 1001)));
select test.hata_bekle('kısa sürücü adı reddedilir', $$insert into public.suruculer (ad) values ('A')$$);
select test.hata_bekle('kırpılmamış sürücü adı reddedilir', $$insert into public.suruculer (ad) values (' Boşluklu Ad ')$$);
select test.hata_bekle('12 rakamlı TC no reddedilir', $$insert into public.suruculer (ad, tc_no) values ('Uzun Kimlik', '100000001466')$$);
select test.hata_bekle('harf içeren TC no reddedilir', $$insert into public.suruculer (ad, tc_no) values ('Harfli Kimlik', '1000000014a')$$);
select test.hata_bekle('çok uzun telefon reddedilir', format($$insert into public.suruculer (ad, telefon) values ('Uzun Telefon', %L)$$, repeat('5', 41)));
select test.esit('reddedilen araçlar eklenmedi', (select count(*) from public.araclar)::text, '3');
select test.esit('reddedilen sürücüler eklenmedi', (select count(*) from public.suruculer)::text, '2');

-- 8. Salt okunur firma: okur, yazamaz
select test.sahip();
update public.firmalar set deneme_bitis = public.bugun() - 1 where id = :'fh';
select test.giris(:'h1');
select test.esit('denemesi biten firma araçlarını görür', (select count(*) from public.araclar)::text, '3');
select test.esit('denemesi biten firma sürücülerini görür', (select count(*) from public.suruculer)::text, '2');
select test.esit('denemesi biten firmanın yöneticisi kimlikleri görür', (select count(*) from public.surucu_kimlikleri())::text, '2');
select test.hata_bekle('denemesi biten firma araç ekleyemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34 GEC 01')$$, 'row-level security');
select test.hata_bekle('denemesi biten firma sürücü ekleyemez', $$insert into public.suruculer (ad) values ('Geç Kalan Sürücü')$$, 'row-level security');
with g as (update public.araclar set durum = 'bakimda' where id = :'a2' returning 1)
  select test.esit('denemesi biten firma araç güncelleyemez', (select count(*) from g)::text, '0');
with g as (update public.suruculer set tc_no = '2' where id = :'s1' returning 1)
  select test.esit('denemesi biten firma sürücü güncelleyemez', (select count(*) from g)::text, '0');
select test.giris(:'k1');
insert into public.araclar (tur, plaka) values ('dorse', '06 KRT 06');
select test.esit('bir firmanın süresi bitince diğeri etkilenmez', (select count(*) from public.araclar)::text, '2');
select test.sahip();
update public.firmalar set durum = 'durduruldu', deneme_bitis = public.bugun() + 5 where id = :'fh';
select test.giris(:'h2');
select test.hata_bekle('durdurulan firma araç ekleyemez', $$insert into public.araclar (tur, plaka) values ('cekici', '34 DUR 01')$$, 'row-level security');
select test.sahip();
update public.firmalar set durum = 'etkin' where id = :'fh';
select test.giris(:'h2');
insert into public.suruculer (ad) values ('Etkin Firma Sürücüsü');
select test.esit('etkin firma yeniden yazar', (select count(*) from public.suruculer)::text, '3');

select test.sahip();
