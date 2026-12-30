-- v2 iş kayıtları testleri: firma ayrımı, ekran ve şube yetkisi, sıra numarası, araç sınırı, sürücü, etkinlik.
-- 01_temel.sql'in bıraktığı durumdan devam eder.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set a4 a0000000-0000-0000-0000-000000000004
\set b1 b0000000-0000-0000-0000-000000000001
\set g1 c0000000-0000-0000-0000-000000000001
select test.sahip();
select id as fa from public.firmalar where kod = 'aras' \gset
select id as fb from public.firmalar where kod = 'batum' \gset
select id as s_merkez from public.subeler where firma_id = :'fa' and ad = 'MERKEZ' \gset
select id as s_izmir from public.subeler where firma_id = :'fa' and ad = 'İzmir' \gset

-- 1. Girişsiz ve firmasız
select test.anonim();
select test.hata_bekle('girişsiz: müşteriler okunamaz', 'select count(*) from public.musteriler');
select test.hata_bekle('girişsiz: sipariş eklenemez', $$insert into public.siparisler (musteri_id, cikis, varis) values (gen_random_uuid(), 'İstanbul', 'Münih')$$);
select test.hata_bekle('girişsiz: sürücü seferleri okunamaz', 'select public.surucu_seferlerim()');
select test.giris(:'g1');
select test.esit('firmasız kişi kayıt görmez', (select count(*) from public.musteriler)::text, '0');
select test.hata_bekle('firmasız kişi kayıt ekleyemez', $$insert into public.musteriler (ad) values ('Sahte Müşteri')$$, 'yetki_yok');

-- 2. Yönetici kayıt girer; firma ve sıra numarası kendiliğinden gelir
select test.giris(:'a1');
insert into public.musteriler (ad, sehir, sube_id) values ('Aras Tekstil', 'Bursa', :'s_merkez') returning id as m1 \gset
insert into public.musteriler (ad, sehir, sube_id) values ('Ege Seramik', 'İzmir', :'s_izmir') returning id as m2 \gset
select test.esit('firma kendiliğinden atanır', (select firma_id::text from public.musteriler where id = :'m1'), :'fa');
insert into public.musteriler (firma_id, ad) values (:'fb', 'Başka Firmaya Yazma Denemesi') returning id as m3 \gset
select test.esit('firma elle verilse de üyenin firması yazılır', (select firma_id::text from public.musteriler where id = :'m3'), :'fa');
insert into public.tasiyicilar (ad) values ('Öz-Yol Nakliyat') returning id as t1 \gset
insert into public.araclar (plaka, dorse_plaka, sube_id) values ('34 ABC 123', '34 DRS 456', :'s_merkez') returning id as v1 \gset
insert into public.araclar (plaka, tasiyici_id) values ('35 OZY 10', :'t1') returning id as v2 \gset
insert into public.araclar (plaka) values ('06 ANK 06') returning id as v3 \gset
select test.hata_bekle('paketin araç sınırı aşılamaz', $$insert into public.araclar (plaka) values ('07 ANT 07')$$, 'arac_siniri');
select test.hata_bekle('aynı plaka iki kez girilemez', $$insert into public.araclar (plaka) values ('34abc123')$$);
update public.araclar set arsiv = true where id = :'v3';
insert into public.araclar (plaka) values ('07 ANT 07') returning id as v4 \gset
select test.esit('arşivlenen araç sınırdan düşer', (select count(*) from public.araclar where not arsiv)::text, '3');
select test.hata_bekle('sınır doluyken arşivden geri alınamaz', format($$update public.araclar set arsiv = false where id = %L$$, :'v3'), 'arac_siniri');
insert into public.suruculer (ad, telefon) values ('Ahmet Aras', '0532 000 00 00') returning id as d1 \gset
insert into public.suruculer (ad) values ('Hasan Çelik') returning id as d2 \gset
insert into public.siparisler (musteri_id, cikis, varis, kg, palet, tutar, para_birimi, kur, sube_id)
  values (:'m1', 'Bursa', 'Münih', 9000, 14, 3400, 'EUR', 36.5, :'s_merkez') returning id as o1, no as o1no \gset
insert into public.siparisler (musteri_id, cikis, varis, palet, tutar, sube_id)
  values (:'m2', 'İzmir', 'Ankara', 10, 12000, :'s_izmir') returning id as o2, no as o2no \gset
select test.esit('sipariş numaraları firma içinde sırayla verilir', :'o1no' || ',' || :'o2no', '1,2');
update public.siparisler set no = 99, firma_id = :'fb', notlar = 'not' where id = :'o1';
select test.esit('numara ve firma sonradan değişmez', (select no::text || (firma_id = :'fa')::text || notlar from public.siparisler where id = :'o1'), '1truenot');
select test.hata_bekle('silme yoktur', format($$delete from public.siparisler where id = %L$$, :'o1'), 'permission denied');
insert into public.seferler (arac_id, surucu_id, uluslararasi, maliyet, sube_id) values (:'v1', :'d1', true, 52000, :'s_merkez') returning id as r1, no as r1no \gset
insert into public.sefer_siparisleri (sefer_id, siparis_id, bosaltma_sira) values (:'r1', :'o1', 1);
select test.esit('sefer–sipariş bağında firma seferden gelir', (select firma_id::text from public.sefer_siparisleri where sefer_id = :'r1'), :'fa');
select test.hata_bekle('bir sipariş iki sefere bağlanamaz', format($$insert into public.sefer_siparisleri (sefer_id, siparis_id) values (%L, %L)$$, :'r1', :'o1'));
insert into public.giderler (sefer_id, tur, tutar) values (:'r1', 'yakit', 29000);
insert into public.odemeler (yon, musteri_id, siparis_id, tutar, para_birimi) values ('tahsilat', :'m1', :'o1', 1000, 'EUR');
select test.hata_bekle('tahsilat taşıyıcıya yazılamaz', format($$insert into public.odemeler (yon, tasiyici_id, tutar) values ('tahsilat', %L, 10)$$, :'t1'));
insert into public.teklifler (musteri_id, cikis, varis, tutar) values (:'m1', 'Bursa', 'Köln', 3100) returning no as q1no \gset
select test.esit('teklif numarası ayrı sayılır', :'q1no', '1');
insert into public.gumruk_takip (mrn, tur, sefer_id) values ('26TR34000012345678', 'T1', :'r1');
select test.hata_bekle('geçersiz MRN reddedilir', $$insert into public.gumruk_takip (mrn, tur) values ('abc', 'T1')$$);

-- 3. Başka firma: göremez, değiştiremez, bağlayamaz
select test.giris(:'b1');
select test.esit('başka firma kayıt görmez', (select (select count(*) from public.musteriler) + (select count(*) from public.siparisler) + (select count(*) from public.seferler)
  + (select count(*) from public.araclar) + (select count(*) from public.suruculer) + (select count(*) from public.odemeler) + (select count(*) from public.giderler)
  + (select count(*) from public.teklifler) + (select count(*) from public.gumruk_takip) + (select count(*) from public.sefer_siparisleri) + (select count(*) from public.etkinlik))::text, '0');
with d as (update public.siparisler set notlar = 'ele geçti' where id = :'o1' returning 1)
select test.esit('başka firmanın siparişi değiştirilemez', (select count(*) from d)::text, '0');
select test.hata_bekle('başka firmanın müşterisine sipariş açılamaz', format($$insert into public.siparisler (musteri_id, cikis, varis) values (%L, 'Batum', 'Tiflis')$$, :'m1'));
select test.hata_bekle('başka firmanın seferine sipariş bağlanamaz', format($$insert into public.sefer_siparisleri (sefer_id, siparis_id) values (%L, %L)$$, :'r1', :'o2'), 'yetki_yok');
insert into public.musteriler (ad) values ('Batum Ticaret') returning id as mb \gset
insert into public.siparisler (musteri_id, cikis, varis) values (:'mb', 'Batum', 'Tiflis') returning id as ob, no as obno \gset
select test.esit('her firmanın numarası 1''den başlar', :'obno', '1');
insert into public.araclar (plaka) values ('34 ABC 123');
select test.esit('aynı plaka başka firmada girilebilir', (select count(*) from public.araclar)::text, '1');

-- 4. Personel: yalnız yetkili ekran ve şube
select test.giris(:'a2');
select test.esit('personel yalnız kendi şubesinin siparişini görür', (select string_agg(varis, ',') from public.siparisler), 'Ankara');
select test.esit('personel açılır liste için müşterileri görür (şubesine göre)', (select string_agg(ad, ',' order by ad) from public.musteriler), 'Başka Firmaya Yazma Denemesi,Ege Seramik');
select test.esit('yetkisi olmayan ekranların kaydı görünmez', (select (select count(*) from public.odemeler) + (select count(*) from public.giderler) + (select count(*) from public.araclar)
  + (select count(*) from public.suruculer) + (select count(*) from public.teklifler) + (select count(*) from public.gumruk_takip) + (select count(*) from public.etkinlik))::text, '0');
insert into public.siparisler (musteri_id, cikis, varis, sube_id) values (:'m2', 'İzmir', 'Konya', :'s_izmir') returning id as o3, no as o3no \gset
select test.esit('yazma yetkili personel sipariş açar; numara sürer', :'o3no', '3');
select test.hata_bekle('personel başka şubeye sipariş açamaz', format($$insert into public.siparisler (musteri_id, cikis, varis, sube_id) values (%L, 'İzmir', 'Konya', %L)$$, :'m2', :'s_merkez'));
select test.hata_bekle('personel kaydı başka şubeye taşıyamaz', format($$update public.siparisler set sube_id = %L where id = %L$$, :'s_merkez', :'o3'));
with d as (update public.siparisler set notlar = 'x' where id = :'o1' returning 1)
select test.esit('personel göremediği şubenin siparişini değiştiremez', (select count(*) from d)::text, '0');
select test.hata_bekle('personel yetkisiz ekrana kayıt giremez (araç)', $$insert into public.araclar (plaka) values ('35 SIZ 35')$$);
select test.hata_bekle('personel yetkisiz ekrana kayıt giremez (ödeme)', format($$insert into public.odemeler (yon, musteri_id, tutar) values ('tahsilat', %L, 5)$$, :'m2'));
select test.hata_bekle('personel sefer açamaz', $$insert into public.seferler (uluslararasi) values (false)$$);
select test.giris(:'a3');
select test.esit('salt okunur finans personeli ödemeleri görür', (select count(*) from public.odemeler)::text, '1');
select test.hata_bekle('salt okunur personel ödeme giremez', format($$insert into public.odemeler (yon, musteri_id, tutar) values ('tahsilat', %L, 5)$$, :'m1'));
with d as (update public.odemeler set tutar = 1 returning 1)
select test.esit('salt okunur personel ödeme değiştiremez', (select count(*) from d)::text, '0');
select test.esit('finans personeli etkinlik kaydını göremez', (select count(*) from public.etkinlik)::text, '0');

-- 5. Sürücü: yalnızca kendi seferi, ücret bilgisi olmadan
select test.giris(:'a4');
select test.esit('sürücü tabloları göremez', (select (select count(*) from public.seferler) + (select count(*) from public.siparisler) + (select count(*) from public.musteriler))::text, '0');
select test.esit('kartı bağlanmamış sürücünün seferi yoktur', public.surucu_seferlerim()::text, '[]');
select test.hata_bekle('sürücü kendini karta bağlayamaz', format($$select public.surucu_bagla(%L, %L)$$, :'a4', :'d1'), 'yetki_yok');
select test.giris(:'a1');
select test.hata_bekle('başka firmanın sürücü kartı bağlanamaz', format($$select public.surucu_bagla(%L, gen_random_uuid())$$, :'a4'), 'gecersiz_kayit');
select test.hata_bekle('sürücü olmayan üyeye kart bağlanamaz', format($$select public.surucu_bagla(%L, %L)$$, :'a2', :'d1'), 'gecersiz_kayit');
select public.surucu_bagla(:'a4', :'d1');
insert into public.seferler (arac_id, surucu_id) values (:'v2', :'d2') returning id as r2 \gset
select test.giris(:'a4');
select test.esit('sürücü yalnız kendi seferini görür', jsonb_array_length(public.surucu_seferlerim())::text, '1');
select test.esit('sürücüye yük bilgisi gelir', public.surucu_seferlerim() #>> '{0,yukler,0,varis}', 'Münih');
select test.esit('sürücüye ücret ve maliyet gitmez', (public.surucu_seferlerim()::text ~ '3400|52000|tutar|maliyet')::text, 'false');
select public.surucu_durum_bildir(:'r1', 'yuklendi');
select test.hata_bekle('sürücü durumu geri alamaz', format($$select public.surucu_durum_bildir(%L, 'planlandi')$$, :'r1'), 'gecersiz_kayit');
select test.hata_bekle('sürücü seferi iptal edemez', format($$select public.surucu_durum_bildir(%L, 'iptal')$$, :'r1'), 'gecersiz_kayit');
select test.hata_bekle('sürücü başkasının seferini değiştiremez', format($$select public.surucu_durum_bildir(%L, 'yolda')$$, :'r2'), 'yetki_yok');
select test.giris(:'b1');
select test.hata_bekle('başka firmanın yöneticisi sürücü durumu bildiremez', format($$select public.surucu_durum_bildir(%L, 'yolda')$$, :'r1'), 'yetki_yok');

-- 6. Etkinlik kaydı ve durdurulan firma
select test.giris(:'a1');
select test.esit('sürücünün bildirimi sefere işlenir', (select durum from public.seferler where id = :'r1'), 'yuklendi');
select test.esit('etkinlik: kim ne yaptı', (select string_agg(islem, ',' order by id) from public.etkinlik where kayit_id = :'v3'), 'ekledi,arsivledi');
select test.esit('etkinlik: sürücünün değişikliği sürücü adına yazılır', (select kullanici_id::text from public.etkinlik where kayit_id = :'r1' order by id desc limit 1), :'a4');
select test.hata_bekle('etkinlik kaydı elle yazılamaz', format($$insert into public.etkinlik (firma_id, tablo, islem) values (%L, 'x', 'y')$$, :'fa'), 'permission denied');
select test.hata_bekle('sıra sayacına elle dokunulamaz', $$update public.sayaclar set son = 0$$, 'permission denied');
select test.giris(:'p');
select test.esit('platform yöneticisi firma verisini göremez', (select (select count(*) from public.musteriler) + (select count(*) from public.siparisler) + (select count(*) from public.odemeler))::text, '0');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.giris(:'a1');
select test.esit('durdurulan firmada kayıtlar okunur', (select count(*) from public.siparisler)::text, '3');
select test.hata_bekle('durdurulan firmada kayıt eklenemez', format($$insert into public.siparisler (musteri_id, cikis, varis) values (%L, 'Bursa', 'Lyon')$$, :'m1'));
with d as (update public.siparisler set notlar = 'y' returning 1)
select test.esit('durdurulan firmada kayıt değiştirilemez', (select count(*) from d)::text, '0');
select test.giris(:'a4');
select test.hata_bekle('durdurulan firmada sürücü durum bildiremez', format($$select public.surucu_durum_bildir(%L, 'yolda')$$, :'r1'), 'yetki_yok');
