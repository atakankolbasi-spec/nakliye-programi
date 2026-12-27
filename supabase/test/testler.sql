-- Firma, üye ve davet kurallarının testleri. Her satır 'ok' yazmalı; ilk hatada durur.
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set b1 b0000000-0000-0000-0000-000000000001
\set c1 c0000000-0000-0000-0000-000000000001
insert into auth.users (id, email) values
  (:'a1', 'ali@aras.test'), (:'a2', 'ayse@aras.test'), (:'b1', 'banu@batum.test'), (:'c1', 'cem@can.test');

-- 1. Giriş yapmamış biri
select test.anonim();
select test.hata_bekle('girişsiz: firmalar okunamaz', 'select count(*) from public.firmalar');
select test.hata_bekle('girişsiz: üyeler okunamaz', 'select count(*) from public.firma_uyeleri');
select test.hata_bekle('girişsiz: davetler okunamaz', 'select count(*) from public.davetler');
select test.hata_bekle('girişsiz: firma kurulamaz', $$select public.firma_olustur('Aras Nakliyat', 'Ali Aras')$$);
select test.hata_bekle('girişsiz: davet üretilemez', $$select public.davet_olustur('operasyon')$$);
select test.hata_bekle('girişsiz: davet kabul edilemez', $$select public.davet_kabul('x', 'Ali Aras')$$);
select test.hata_bekle('girişsiz: davet iptal edilemez', $$select public.davet_iptal('x')$$);
select test.hata_bekle('girişsiz: rol değiştirilemez', format('select public.uye_rol_degistir(%L, %L)', :'a1', 'yonetici'));
select test.hata_bekle('girişsiz: üye çıkarılamaz', format('select public.uye_cikar(%L)', :'a1'));
select test.hata_bekle('girişsiz: firmam çağrılamaz', 'select public.firmam()');
select test.esit('girişsiz: bilinmeyen davetin bilgisi boş', (select count(*) from public.davet_bilgisi('yok'))::text, '0');

-- 2. Firma kurma
select test.giris(:'a1');
select test.esit('firmasız kullanıcı firma görmez', (select count(*) from public.firmalar)::text, '0');
select test.esit('firmasız kullanıcı yazamaz', public.yazabilirim()::text, 'false');
select test.hata_bekle('kısa firma adı reddedilir', $$select public.firma_olustur(' A ', 'Ali Aras')$$, 'gecersiz_ad');
select test.hata_bekle('boş ad soyad reddedilir', $$select public.firma_olustur('Aras Nakliyat', '  ')$$, 'gecersiz_ad');
select public.firma_olustur('  Aras Nakliyat  ', ' Ali Aras ') as fa \gset
select test.esit('firma adı kırpılır', (select ad from public.firmalar), 'Aras Nakliyat');
select test.esit('yeni firma denemededir', (select durum::text from public.firmalar), 'deneme');
select test.esit('deneme 14 gündür', (select (deneme_bitis - public.bugun())::text from public.firmalar), '14');
select test.esit('kuran kişi yöneticidir', public.rolum()::text, 'yonetici');
select test.esit('üye satırı e-postayı taşır', (select eposta from public.firma_uyeleri), 'ali@aras.test');
select test.esit('üye satırı adı kırpar', (select ad_soyad from public.firma_uyeleri), 'Ali Aras');
select test.esit('yönetici yazabilir', public.yazabilirim()::text, 'true');
select test.hata_bekle('ikinci firma kurulamaz', $$select public.firma_olustur('İkinci Firma', 'Ali Aras')$$, 'zaten_uye');

select test.giris(:'b1');
select public.firma_olustur('Batum Lojistik', 'Banu Batum') as fb \gset

-- 3. Firma ayrımı ve doğrudan yazma yasağı (B, A'ya dokunamaz)
select test.esit('B yalnızca kendi firmasını görür', (select string_agg(ad, ',') from public.firmalar), 'Batum Lojistik');
select test.esit('B yalnızca kendi üyelerini görür', (select string_agg(eposta, ',') from public.firma_uyeleri), 'banu@batum.test');
select test.hata_bekle('doğrudan firma eklenemez', $$insert into public.firmalar (ad) values ('Sahte Firma')$$);
select test.hata_bekle('doğrudan üye eklenemez',
  format('insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values (%L, %L, %L, %L, %L)', :'fa', :'c1', 'yonetici', 'Cem Can', 'cem@can.test'));
select test.hata_bekle('deneme süresi istemciden uzatılamaz', 'update public.firmalar set deneme_bitis = deneme_bitis + 365');
select test.hata_bekle('firma durumu istemciden değiştirilemez', $$update public.firmalar set durum = 'etkin'$$);
select test.hata_bekle('rol doğrudan değiştirilemez', $$update public.firma_uyeleri set rol = 'goruntuleyici'$$);
select test.hata_bekle('üye doğrudan silinemez', 'delete from public.firma_uyeleri');
select test.hata_bekle('firma silinemez', 'delete from public.firmalar');
select test.hata_bekle('davet doğrudan eklenemez',
  format('insert into public.davetler (firma_id, rol, olusturan) values (%L, %L, %L)', :'fa', 'yonetici', :'b1'));
update public.firmalar set ad = 'Ele Geçirildi' where id = :'fa';
select test.hata_bekle('B, A üyesinin rolünü değiştiremez', format('select public.uye_rol_degistir(%L, %L)', :'a1', 'goruntuleyici'), 'yetki_yok');
select test.hata_bekle('B, A üyesini çıkaramaz', format('select public.uye_cikar(%L)', :'a1'), 'yetki_yok');

select test.giris(:'a1');
select test.esit('B, A firmasının adını değiştiremedi', (select ad from public.firmalar), 'Aras Nakliyat');
update public.firmalar set ad = 'Aras Uluslararası';
select test.esit('yönetici kendi firma adını değiştirir', (select ad from public.firmalar), 'Aras Uluslararası');
select test.hata_bekle('firma adı boşaltılamaz', $$update public.firmalar set ad = ' '$$);

-- 4. Davet
select test.hata_bekle('geçersiz rol ile davet üretilemez', $$select public.davet_olustur('patron')$$);
select kod as d1 from public.davet_olustur('operasyon') \gset
select test.esit('davet kodu tahmin edilemeyecek uzunlukta', (length(:'d1') >= 32)::text, 'true');
select test.esit('yönetici davetini görür', (select count(*) from public.davetler)::text, '1');
select test.esit('davet 7 gün geçerli', (select (son_gecerlilik::date - now()::date)::text from public.davetler), '7');

select test.giris(:'b1');
select test.esit('B, A davetini göremez', (select count(*) from public.davetler)::text, '0');
select test.hata_bekle('B, A davetini iptal edemez', format('select public.davet_iptal(%L)', :'d1'), 'davet_gecersiz');
select test.hata_bekle('firması olan daveti kabul edemez', format('select public.davet_kabul(%L, %L)', :'d1', 'Banu Batum'), 'zaten_uye');

select test.anonim();
select test.esit('girişsiz: davet bilgisi firma adını verir', (select firma_adi from public.davet_bilgisi(:'d1')), 'Aras Uluslararası');
select test.esit('girişsiz: davet bilgisi rolü verir', (select rol::text from public.davet_bilgisi(:'d1')), 'operasyon');

select test.giris(:'a2');
select test.hata_bekle('davet kabulünde ad zorunlu', format('select public.davet_kabul(%L, %L)', :'d1', ' '), 'gecersiz_ad');
select test.esit('davet kabulü firmayı döndürür', public.davet_kabul(:'d1', 'Ayşe Aras')::text, :'fa');
select test.esit('davetli, davetteki rolü alır', public.rolum()::text, 'operasyon');
select test.esit('davetli firma arkadaşlarını görür', (select count(*) from public.firma_uyeleri)::text, '2');
select test.esit('operasyon yazabilir', public.yazabilirim()::text, 'true');
select test.esit('operasyon davetleri göremez', (select count(*) from public.davetler)::text, '0');
select test.hata_bekle('operasyon davet üretemez', $$select public.davet_olustur('goruntuleyici')$$, 'yetki_yok');
select test.hata_bekle('operasyon kendini yönetici yapamaz', format('select public.uye_rol_degistir(%L, %L)', :'a2', 'yonetici'), 'yetki_yok');
select test.hata_bekle('operasyon üye çıkaramaz', format('select public.uye_cikar(%L)', :'a1'), 'yetki_yok');
update public.firmalar set ad = 'Operasyon Değiştirdi';
select test.esit('operasyon firma adını değiştiremez', (select ad from public.firmalar), 'Aras Uluslararası');

select test.giris(:'c1');
select test.hata_bekle('kullanılmış davet ikinci kez kullanılamaz', format('select public.davet_kabul(%L, %L)', :'d1', 'Cem Can'), 'davet_gecersiz');
select test.anonim();
select test.esit('kullanılmış davetin bilgisi boş', (select count(*) from public.davet_bilgisi(:'d1'))::text, '0');

select test.giris(:'a1');
select kod as d2 from public.davet_olustur('goruntuleyici') \gset
select kod as d3 from public.davet_olustur('goruntuleyici') \gset
select public.davet_iptal(:'d3');
select test.sahip();
update public.davetler set son_gecerlilik = now() - interval '1 minute' where kod = :'d2';
select test.anonim();
select test.esit('süresi dolmuş davetin bilgisi boş', (select count(*) from public.davet_bilgisi(:'d2'))::text, '0');
select test.esit('iptal edilmiş davetin bilgisi boş', (select count(*) from public.davet_bilgisi(:'d3'))::text, '0');
select test.giris(:'a1');
select test.hata_bekle('kullanılmış davet iptal edilemez', format('select public.davet_iptal(%L)', :'d1'), 'davet_gecersiz');
select test.sahip();
delete from auth.users where id = :'c1';
insert into auth.users (id, email) values (:'c1', 'cem@can.test');
select test.giris(:'c1');
select test.hata_bekle('süresi dolmuş davet kabul edilmez', format('select public.davet_kabul(%L, %L)', :'d2', 'Cem Can'), 'davet_gecersiz');
select test.hata_bekle('iptal edilmiş davet kabul edilmez', format('select public.davet_kabul(%L, %L)', :'d3', 'Cem Can'), 'davet_gecersiz');
select test.hata_bekle('bilinmeyen davet kabul edilmez', $$select public.davet_kabul('yok', 'Cem Can')$$, 'davet_gecersiz');
select test.esit('reddedilen kullanıcı firmasız kalır', coalesce(public.firmam()::text, 'yok'), 'yok');

-- 5. Firma yöneticisiz kalamaz
select test.giris(:'a1');
select test.hata_bekle('son yönetici rolünü düşüremez', format('select public.uye_rol_degistir(%L, %L)', :'a1', 'operasyon'), 'son_yonetici');
select test.hata_bekle('son yönetici çıkarılamaz', format('select public.uye_cikar(%L)', :'a1'), 'son_yonetici');
select test.hata_bekle('başka firmanın üyesi yönetici yapılamaz', format('select public.uye_rol_degistir(%L, %L)', :'b1', 'yonetici'), 'yetki_yok');
select public.uye_rol_degistir(:'a2', 'yonetici');
select public.uye_rol_degistir(:'a1', 'goruntuleyici');
select test.esit('ikinci yönetici varken rol düşürülür', public.rolum()::text, 'goruntuleyici');
select test.esit('görüntüleyici yazamaz', public.yazabilirim()::text, 'false');
select test.giris(:'a2');
select public.uye_cikar(:'a1');
select test.giris(:'a1');
select test.esit('çıkarılan üye firmayı artık görmez', (select count(*) from public.firmalar)::text, '0');
select test.esit('çıkarılan üye üyeleri artık görmez', (select count(*) from public.firma_uyeleri)::text, '0');

-- 6. Deneme süresi ve firma durumu
select test.sahip();
update public.firmalar set deneme_bitis = public.bugun() where id = :'fa';
select test.giris(:'a2');
select test.esit('denemenin son günü yazılabilir', public.yazabilirim()::text, 'true');
select test.sahip();
update public.firmalar set deneme_bitis = public.bugun() - 1 where id = :'fa';
select test.giris(:'a2');
select test.esit('deneme bitince yazılamaz', public.yazabilirim()::text, 'false');
select test.esit('deneme bitince okunabilir', (select count(*) from public.firmalar)::text, '1');
select test.sahip();
update public.firmalar set durum = 'etkin' where id = :'fa';
select test.giris(:'a2');
select test.esit('etkin firma yazılabilir', public.yazabilirim()::text, 'true');
select test.sahip();
update public.firmalar set durum = 'durduruldu' where id = :'fa';
select test.giris(:'a2');
select test.esit('durdurulan firma yazılamaz', public.yazabilirim()::text, 'false');
select test.giris(:'b1');
select test.esit('A durdurulunca B etkilenmez', public.yazabilirim()::text, 'true');

select test.sahip();
select 'TOPLAM ' || gecen || ' kontrol geçti' from test.sayac;
