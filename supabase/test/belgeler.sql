-- Belge alanlarının testleri: eski kayıtların numaralanması, CMR numarası, firma adresi, yeni yük alanları.
\set e1 e1000000-0000-0000-0000-0000000000ff
\set e2 e2000000-0000-0000-0000-0000000000ff
\set k1 e1000000-0000-0000-0000-000000000011
\set k2 e1000000-0000-0000-0000-000000000012
\set k3 e1000000-0000-0000-0000-000000000013
\set k4 e2000000-0000-0000-0000-000000000011
\set m1 e1000000-0000-0000-0000-0000000000c1
\set c1 e1000000-0000-0000-0000-0000000000a1
\set s1 e1000000-0000-0000-0000-0000000000d1
select test.sahip();

-- 0005 öncesi eklenen kayıtlar
select test.esit('eski yükler sefer ve yük sırasına göre numaralanır', (select string_agg(gonderici || '=' || cmr_sira, ',' order by cmr_sira) from public.sefer_yukleri where firma_id = :'e1'), 'Birinci=1,İkinci=2,Üçüncü=3');
select test.esit('her firmanın numarası 1''den başlar', (select cmr_sira::text from public.sefer_yukleri where firma_id = :'e2'), '1');
select test.esit('sayaç son numarada kalır', (select string_agg(cmr_son::text, ',' order by cmr_son) from public.sefer_sayaclari where firma_id in (:'e1', :'e2')), '1,3');
select test.esit('eski yükün bilgileri değişmez', (select yukleme_yeri || '|' || navlun || '|' || sira from public.sefer_yukleri where gonderici = 'İkinci'), 'Konya|200.00|2');
select test.esit('eski yükte yeni alanlar boş başlar', (select '[' || gonderici_adres || alici_adres || ambalaj || ']' from public.sefer_yukleri where gonderici = 'İkinci'), '[]');
select test.esit('eski firmada adres ve telefon boş başlar', (select '[' || adres || telefon || ']' from public.firmalar where id = :'e1'), '[]');

insert into auth.users (id, email) values (:'k1', 'yon@eski.test'), (:'k2', 'ops@eski.test'), (:'k3', 'gor@eski.test'), (:'k4', 'yon@eskiiki.test');
insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values
  (:'e1', :'k1', 'yonetici', 'Eski Yönetici', 'yon@eski.test'), (:'e1', :'k2', 'operasyon', 'Eski Operasyon', 'ops@eski.test'),
  (:'e1', :'k3', 'goruntuleyici', 'Eski Görüntüleyici', 'gor@eski.test'), (:'e2', :'k4', 'yonetici', 'Öteki Yönetici', 'yon@eskiiki.test');

-- Firma adresi ve telefonu
select test.giris(:'k1');
with g as (update public.firmalar set adres = 'Ostim OSB 12. Cad. No 4 Ankara', telefon = '0312 555 01 01' where id = :'e1' returning 1)
  select test.esit('yönetici firma adresini yazar', (select count(*) from g)::text, '1');
with g as (update public.firmalar set adres = 'Ele geçirildi' where id = :'e2' returning 1)
  select test.esit('yönetici başka firmanın adresini değiştiremez', (select count(*) from g)::text, '0');
select test.hata_bekle('adres 200 harfi geçemez', format('update public.firmalar set adres = %L', repeat('a', 201)), 'check');
select test.hata_bekle('telefon 40 harfi geçemez', format('update public.firmalar set telefon = %L', repeat('1', 41)), 'check');
select test.hata_bekle('yönetici firma durumunu değiştiremez', $$update public.firmalar set durum = 'etkin'$$, 'permission denied');
select test.giris(:'k2');
with g as (update public.firmalar set telefon = '0' where id = :'e1' returning 1)
  select test.esit('operasyon firma bilgisini değiştiremez', (select count(*) from g)::text, '0');
select test.esit('operasyon firma adresini okur', (select adres from public.firmalar), 'Ostim OSB 12. Cad. No 4 Ankara');
select test.giris(:'k3');
with g as (update public.firmalar set telefon = '0' where id = :'e1' returning 1)
  select test.esit('görüntüleyici firma bilgisini değiştiremez', (select count(*) from g)::text, '0');
select test.giris(:'k4');
select test.esit('başka firma adresi göremez', (select count(*) from public.firmalar where adres <> '')::text, '0');
select test.anonim();
select test.hata_bekle('girişsiz: firma adresi değiştirilemez', $$update public.firmalar set adres = 'x'$$, 'permission denied');

-- Yeni yük alanları ve CMR numarası
select test.giris(:'k2');
\set sefer '{"tur":"yurtdisi","cekici_id":"' :c1 '","surucu_id":"' :s1 '"}'
\set y1 '{"musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04","gonderici":"Ege Tekstil","gonderici_adres":"  OSB 12. Cad. No 4 Ankara ","alici":"Holland Textiles BV","alici_adres":"Havenstraat 5 Rotterdam","ambalaj":"Palet"}'
\set y2 '{"musteri_id":"' :m1 '","yukleme_yeri":"Eskişehir","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04"}'
select public.sefer_kaydet(null, :'sefer', ('[' || :'y1' || ',' || :'y2' || ']')::jsonb) as sf \gset
select test.esit('yeni yükler sıradaki CMR numarasını alır', (select string_agg(cmr_sira::text, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '4,5');
select test.esit('adresler ve ambalaj kırpılarak saklanır', (select gonderici_adres || '|' || alici_adres || '|' || ambalaj from public.sefer_yukleri where sefer_id = :'sf' and sira = 1), 'OSB 12. Cad. No 4 Ankara|Havenstraat 5 Rotterdam|Palet');
select test.esit('yazılmayan adres ve ambalaj boş kalır', (select '[' || gonderici_adres || alici_adres || ambalaj || ']' from public.sefer_yukleri where sefer_id = :'sf' and sira = 2), '[]');
select id as yk1 from public.sefer_yukleri where sefer_id = :'sf' and sira = 1 \gset
select id as yk2 from public.sefer_yukleri where sefer_id = :'sf' and sira = 2 \gset
-- Sırayı değiştir, birini çıkar, yenisini ekle: numaralar yüke bağlı kalır.
\set y2k '{"id":"' :yk2 '","musteri_id":"' :m1 '","yukleme_yeri":"Eskişehir","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04","ambalaj":"Koli"}'
\set y1k '{"id":"' :yk1 '","musteri_id":"' :m1 '","yukleme_yeri":"Ankara","yukleme_tarihi":"2026-12-28","teslim_yeri":"Rotterdam","teslim_tarihi":"2027-01-04"}'
select public.sefer_kaydet(:'sf', :'sefer', ('[' || :'y2k' || ',' || :'y1k' || ']')::jsonb) \g /dev/null
select test.esit('sıra değişince CMR numarası yükle birlikte kalır', (select string_agg(sira || ':' || cmr_sira, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '1:5,2:4');
select test.esit('düzenlemede ambalaj güncellenir, gönderilmeyen adres boşalır', (select string_agg(ambalaj || '/' || gonderici_adres, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), 'Koli/,/');
select public.sefer_kaydet(:'sf', :'sefer', ('[' || :'y2k' || ',' || :'y2' || ']')::jsonb) \g /dev/null
select test.esit('çıkarılan yükün numarası yeniden kullanılmaz', (select string_agg(cmr_sira::text, ',' order by sira) from public.sefer_yukleri where sefer_id = :'sf'), '5,6');
select test.hata_bekle('gönderici adresi 200 harfi geçemez', format('select public.sefer_kaydet(null, %L, %L)', :'sefer', '[' || replace(:'y2', '}', ',"gonderici_adres":"' || repeat('a', 201) || '"}') || ']'), 'check');
select test.hata_bekle('ambalaj 40 harfi geçemez', format('select public.sefer_kaydet(null, %L, %L)', :'sefer', '[' || replace(:'y2', '}', ',"ambalaj":"' || repeat('a', 41) || '"}') || ']'), 'check');
select test.hata_bekle('CMR numarası doğrudan değiştirilemez', 'update public.sefer_yukleri set cmr_sira = 99', 'permission denied');
select test.hata_bekle('sayaç okunamaz', 'select cmr_son from public.sefer_sayaclari', 'permission denied');
select test.giris(:'k3');
select test.hata_bekle('görüntüleyici belge bilgisi yazamaz', format('select public.sefer_kaydet(%L, %L, %L)', :'sf', :'sefer', '[' || :'y2k' || ']'), 'yetki_yok');
select test.esit('görüntüleyici CMR numarasını okur', (select count(*) from public.sefer_yukleri where sefer_id = :'sf' and cmr_sira > 0)::text, '2');
select test.giris(:'k4');
select test.esit('başka firma bu yükleri göremez', (select count(*) from public.sefer_yukleri where sefer_id = :'sf')::text, '0');
select public.sefer_kaydet(null, replace(replace(:'sefer', :'c1', 'e2000000-0000-0000-0000-0000000000a1'), :'s1', 'e2000000-0000-0000-0000-0000000000d1')::jsonb, ('[' || replace(:'y2', :'m1', 'e2000000-0000-0000-0000-0000000000c1') || ']')::jsonb) as sf9 \gset
select test.esit('öteki firmanın numarası kendi sırasından ilerler', (select cmr_sira::text from public.sefer_yukleri where sefer_id = :'sf9'), '2');
select test.sahip();
select test.esit('reddedilen kayıt numara harcamaz', (select cmr_son::text from public.sefer_sayaclari where firma_id = :'e1'), '6');
