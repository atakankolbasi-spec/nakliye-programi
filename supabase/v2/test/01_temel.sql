-- v2 temel testleri: platform yöneticisi, firma açma, üyeler, yetkiler, firma ayrımı.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set a4 a0000000-0000-0000-0000-000000000004
\set a5 a0000000-0000-0000-0000-000000000005
\set a6 a0000000-0000-0000-0000-000000000006
\set b1 b0000000-0000-0000-0000-000000000001
\set g1 c0000000-0000-0000-0000-000000000001
select test.sahip();
insert into auth.users (id, email) values
  (:'p', 'sahip@platform.test'), (:'a1', 'aras.ayse@example.com'), (:'a2', 'aras.ali@example.com'),
  (:'a3', 'aras.asli@example.com'), (:'a4', 'aras.ahmet@example.com'), (:'a5', 'batum.sizma@example.com'),
  (:'a6', 'aras.yeni@example.com'), (:'b1', 'batum.baran@example.com'), (:'g1', 'gezgin@yok.test');
insert into public.platform_yoneticileri values (:'p');

-- 1. Girişsiz ve yetkisiz kişi firma açamaz
select test.anonim();
select test.hata_bekle('girişsiz: firmalar okunamaz', 'select count(*) from public.firmalar');
select test.hata_bekle('girişsiz: firma açılamaz', format($$select public.platform_firma_ac('aras', 'Aras Nakliyat', 'standart', 15, 14, %L, 'ayse', 'Ayşe Aras')$$, :'a1'));
select test.giris(:'g1');
select test.hata_bekle('sıradan kullanıcı firma açamaz', format($$select public.platform_firma_ac('aras', 'Aras Nakliyat', 'standart', 15, 14, %L, 'ayse', 'Ayşe Aras')$$, :'a1'), 'yetki_yok');
select test.hata_bekle('sıradan kullanıcı kendini firmaya yazamaz', format($$insert into public.uyeler (kullanici_id, firma_id, kullanici_adi, ad_soyad, rol) values (%L, gen_random_uuid(), 'gezgin', 'Gezgin', 'yonetici')$$, :'g1'), 'permission denied');
select test.hata_bekle('sıradan kullanıcı kendini platform yöneticisi yapamaz', format($$insert into public.platform_yoneticileri values (%L)$$, :'g1'), 'permission denied');
select test.esit('sıradan kullanıcı platform yöneticilerini göremez', (select count(*) from public.firmalar)::text, '0');

-- 2. Platform yöneticisi firma açar
select test.giris(:'p');
select public.platform_firma_ac('aras', 'Aras Nakliyat', 'standart', 15, 14, :'a1', 'ayse', 'Ayşe Aras') as fa \gset
select public.platform_firma_ac('batum', 'Batum Lojistik', 'baslangic', 2, 30, :'b1', 'baran', 'Baran Batum') as fb \gset
select test.esit('platform yöneticisi bütün firmaları görür', (select count(*) from public.firmalar)::text, '2');
select test.esit('firma denemede açılır', (select durum::text from public.firmalar where id = :'fa'), 'deneme');
select test.esit('deneme bitişi verilen güne göre', (select (deneme_bitis - public.bugun())::text from public.firmalar where id = :'fb'), '30');
select test.hata_bekle('aynı kodla ikinci firma açılamaz', format($$select public.platform_firma_ac('aras', 'Başka', 'standart', 5, 14, %L, 'yeni', 'Yeni Kişi')$$, :'a6'), 'zaten_var');
select test.hata_bekle('hesap e-postası firma koduyla eşleşmeli', format($$select public.platform_firma_ac('cinar', 'Çınar', 'standart', 5, 14, %L, 'sizma', 'Sızma')$$, :'a5'), 'gecersiz_kayit');
select test.hata_bekle('geçersiz firma kodu reddedilir', format($$select public.platform_firma_ac('A B', 'Çınar', 'standart', 5, 14, %L, 'sizma', 'Sızma')$$, :'a5'), 'gecersiz_kayit');
select test.hata_bekle('bir hesap iki firmaya yönetici olamaz', format($$select public.platform_firma_ac('aras2', 'Aras İki', 'standart', 5, 14, %L, 'ayse', 'Ayşe')$$, :'a1'), 'gecersiz_kayit');
select test.hata_bekle('platform yöneticisi firma verisine üye değildir: şube ekleyemez', $$insert into public.subeler (ad) values ('Sızma')$$, 'yetki_yok');

-- 3. Ana yönetici: şube ve personel
select test.giris(:'a1');
select test.esit('yönetici kendi firmasını görür', (select string_agg(kod, ',') from public.firmalar), 'aras');
select test.esit('MERKEZ şubesi kendiliğinden açılır', (select string_agg(ad, ',') from public.subeler), 'MERKEZ');
select id as s_merkez from public.subeler \gset
insert into public.subeler (ad) values ('İzmir') returning id as s_izmir \gset
select test.esit('yönetici şube ekler; firma kendiliğinden atanır', (select firma_id::text from public.subeler where id = :'s_izmir'), :'fa');
select test.hata_bekle('aynı adla ikinci şube olmaz', $$insert into public.subeler (ad) values (' izmir ')$$);
select test.hata_bekle('şubenin firması elle seçilemez', format($$insert into public.subeler (firma_id, ad) values (%L, 'Sızma')$$, :'fb'), 'permission denied');
select public.uye_ekle(:'a2', 'ali', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, array[:'s_izmir']::uuid[]);
select public.uye_ekle(:'a3', 'asli', 'Aslı Aras', 'personel', array['finans'], false, null);
select public.uye_ekle(:'a4', 'ahmet', 'Ahmet Aras', 'surucu', array['finans'], true, null);
select test.esit('yönetici bütün üyeleri görür', (select count(*) from public.uyeler)::text, '4');
select test.esit('sürücüye ekran ve yazma yetkisi verilmez', (select ekranlar::text || yazar::text from public.uyeler where kullanici_id = :'a4'), '{}false');
select test.hata_bekle('başka firmanın koduyla açılmış hesap bağlanamaz', format($$select public.uye_ekle(%L, 'sizma', 'Sızma', 'personel')$$, :'a5'), 'gecersiz_kayit');
select test.hata_bekle('platform yöneticisi firmaya üye yapılamaz', format($$select public.uye_ekle(%L, 'sahip', 'Sahip', 'personel')$$, :'p'), 'gecersiz_kayit');
select test.hata_bekle('aynı hesap iki kez eklenemez', format($$select public.uye_ekle(%L, 'ali', 'Ali', 'personel')$$, :'a2'), 'zaten_var');
select test.hata_bekle('olmayan ekran verilemez', format($$select public.uye_guncelle(%L, 'Ali Aras', 'personel', array['herseyi'], true, null, true)$$, :'a2'), 'gecersiz_kayit');
select test.hata_bekle('başka firmanın şubesi verilemez', format($$select public.uye_guncelle(%L, 'Ali Aras', 'personel', array['siparisler'], true, array[gen_random_uuid()], true)$$, :'a2'), 'gecersiz_kayit');
select test.hata_bekle('tek yönetici kendini personele çeviremez', format($$select public.uye_guncelle(%L, 'Ayşe Aras', 'personel', '{}', false, null, true)$$, :'a1'), 'son_yonetici');
select test.hata_bekle('tek yönetici kendini kapatamaz', format($$select public.uye_guncelle(%L, 'Ayşe Aras', 'yonetici', '{}', false, null, false)$$, :'a1'), 'son_yonetici');
select test.hata_bekle('başka firmanın üyesi değiştirilemez', format($$select public.uye_guncelle(%L, 'Baran', 'personel', '{}', false, null, true)$$, :'b1'), 'yetki_yok');

-- 4. Personel ve sürücü üyeleri yönetemez
select test.giris(:'a2');
select test.esit('personel yalnızca kendini görür', (select string_agg(kullanici_adi, ',') from public.uyeler), 'ali');
select test.hata_bekle('personel üye ekleyemez', format($$select public.uye_ekle(%L, 'sizma', 'Sızma', 'personel')$$, :'a5'), 'yetki_yok');
select test.hata_bekle('personel kendi yetkisini artıramaz', format($$select public.uye_guncelle(%L, 'Ali Aras', 'yonetici', '{}', true, null, true)$$, :'a2'), 'yetki_yok');
select test.hata_bekle('personel üyeler tablosuna elle yazamaz', format($$update public.uyeler set rol = 'yonetici' where kullanici_id = %L$$, :'a2'), 'permission denied');
select test.hata_bekle('şube yetkisi olmayan personel şube ekleyemez', $$insert into public.subeler (ad) values ('Ankara')$$);
select test.esit('personel şubeleri görür', (select count(*) from public.subeler)::text, '2');
select test.esit('yetki sorguları: ekran', public.gorebilirim('siparisler')::text || public.gorebilirim('finans')::text, 'truefalse');
select test.esit('yetki sorguları: yazma', public.yazabilirim('siparisler')::text || public.yazabilirim('finans')::text, 'truefalse');
select test.esit('yetki sorguları: şube', public.subem(:'s_izmir')::text || public.subem(:'s_merkez')::text || public.subem(null)::text, 'truefalsetrue');
select test.giris(:'a4');
select test.esit('sürücü hiçbir ekranı görmez', public.gorebilirim('siparisler', 'seferler', 'finans')::text, 'false');

-- 5. Firma ayrımı
select test.giris(:'b1');
select test.esit('başka firmanın yöneticisi yalnız kendi firmasını görür', (select string_agg(kod, ',') from public.firmalar), 'batum');
select test.esit('başka firmanın şubeleri görünmez', (select string_agg(ad, ',') from public.subeler), 'MERKEZ');
select test.esit('başka firmanın üyeleri görünmez', (select count(*) from public.uyeler)::text, '1');
with d as (update public.subeler set ad = 'Ele Geçti' where id = :'s_izmir' returning 1)
select test.esit('başka firmanın şubesi değiştirilemez', (select count(*) from d)::text, '0');

-- 6. Kapatılan üye ve durdurulan firma
select test.giris(:'a1');
select public.uye_guncelle(:'a3', 'Aslı Aras', 'personel', array['finans'], false, null, false);
select test.giris(:'a3');
select test.esit('kapatılan üye firmasını göremez', (select count(*) from public.firmalar)::text || public.gorebilirim('finans')::text, '0false');
select test.giris(:'a1');
select public.uye_guncelle(:'a3', 'Aslı Aras', 'yonetici', '{}', false, null, true);
select public.uye_guncelle(:'a1', 'Ayşe Aras', 'personel', array['siparisler'], true, null, true);
select test.esit('ikinci yönetici varken ilki personele çevrilebilir', (select rol::text from public.uyeler where kullanici_id = :'a1'), 'personel');
select test.hata_bekle('personele çevrilen artık üye yönetemez', format($$select public.uye_guncelle(%L, 'Ayşe Aras', 'yonetici', '{}', false, null, true)$$, :'a1'), 'yetki_yok');
select test.giris(:'a3');
select public.uye_guncelle(:'a1', 'Ayşe Aras', 'yonetici', '{}', false, null, true);
select public.uye_guncelle(:'a3', 'Aslı Aras', 'personel', array['finans'], false, null, true);
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.giris(:'a1');
select test.esit('durdurulan firmada yönetici okur ama yazamaz', public.gorebilirim('siparisler')::text || public.yazabilirim('siparisler')::text, 'truefalse');
select test.hata_bekle('durdurulan firmada şube eklenemez', $$insert into public.subeler (ad) values ('Bursa')$$);
select test.hata_bekle('yönetici kendi firmasını yeniden açamaz', format($$select public.platform_firma_guncelle(%L, p_durum => 'etkin')$$, :'fa'), 'yetki_yok');
select test.hata_bekle('yönetici firmalar tablosuna elle yazamaz', $$update public.firmalar set durum = 'etkin', arac_siniri = 999$$, 'permission denied');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'deneme', p_deneme_bitis => public.bugun() - 1);
select test.giris(:'a1');
select test.esit('denemesi biten firmada yazılamaz', public.yazabilirim('siparisler')::text, 'false');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin', p_paket => 'filo', p_arac_siniri => 3);
select test.esit('paket ve araç sınırı değişir', (select paket::text || arac_siniri::text from public.firmalar where id = :'fa'), 'filo3');
select test.hata_bekle('olmayan firma güncellenemez', $$select public.platform_firma_guncelle(gen_random_uuid(), p_durum => 'etkin')$$, 'gecersiz_kayit');
select test.giris(:'a1');
select test.esit('yeniden açılan firmada yazılır', public.yazabilirim('siparisler')::text, 'true');
