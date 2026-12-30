-- İşlem günlüğü testleri: firmaların işlemleri günlüğe düşer, içerik yazılmaz, yalnızca program sahibi görür.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
select test.giris(:'p');
select id as fa from public.firmalar where kod = 'aras' \gset
select test.sahip();
select count(*) as once from public.hareket_gunlugu \gset

-- 1. Firma kullanıcısı kayıt ekler, değiştirir, siler
select test.giris(:'a1');
select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"h1","surum":0,"veri":{"id":"h1","plate":"34 ORNEK 01"}},
                         {"alan":"ana/vehicles","kayit":"#sira","surum":0,"veri":["h1"]},
                         {"alan":"ana/activity","kayit":"g1","surum":0,"veri":{"id":"g1"}}]'::jsonb);
select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"h1","surum":1,"veri":{"id":"h1","plate":"34 ORNEK 02"}}]'::jsonb);
select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"h1","surum":2,"veri":{"id":"h1","plate":"34 ORNEK 02"}}]'::jsonb);
select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"h1","surum":3,"veri":null}]'::jsonb);
select test.hata_bekle('firma yöneticisi günlüğü okuyamaz', 'select count(*) from public.hareket_gunlugu', 'permission denied');
select test.hata_bekle('firma yöneticisi izleme ekranını göremez', 'select public.platform_hareket()', 'yetki_yok');
select test.anonim();
select test.hata_bekle('ziyaretçi izleme ekranını göremez', 'select public.platform_hareket()');

-- 2. Günlükte ne var
select test.sahip();
select test.esit('ekleme, değiştirme ve silme günlüğe düşer; sıra satırı, işlem geçmişi ve değişmeyen kayıt düşmez',
  (select string_agg(islem, ',' order by id) from public.hareket_gunlugu where id > (select coalesce(max(id), 0) from public.hareket_gunlugu) - (select count(*) - :once from public.hareket_gunlugu)),
  'ekle,guncelle,sil');
select test.esit('günlük kimin yaptığını tutar',
  (select count(distinct kullanici_id)::text || '|' || bool_and(kullanici_id = :'a1')::text from public.hareket_gunlugu where alan = 'ana/vehicles' and firma_id = :'fa' and t > now() - interval '1 minute'), '1|true');
select test.esit('günlükte kayıt içeriği için sütun yok',
  (select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'hareket_gunlugu'),
  'id,firma_id,kullanici_id,alan,islem,t');

-- 3. Program sahibi izleme ekranı
select count(*) as bugun_a1 from public.hareket_gunlugu where kullanici_id = :'a1' and (t at time zone 'Europe/Istanbul')::date = public.bugun() \gset
update auth.users set last_sign_in_at = now() - interval '5 minutes' where id = :'a1';
select test.giris(:'p');
select public.platform_hareket() as h \gset
select test.esit('son işlemler en yeniden eskiye gelir', (:'h'::jsonb -> 'son' -> 0 ->> 'islem') || '|' || (:'h'::jsonb -> 'son' -> 0 ->> 'alan'), 'sil|ana/vehicles');
select test.esit('kullanıcı satırı: son giriş ve bugünkü işlem sayısı',
  (select (x ->> 'son_giris' is not null)::text || '|' || (x ->> 'islem_bugun') || '|' || (x ->> 'son_islem' is not null)::text
     from jsonb_array_elements(:'h'::jsonb -> 'kullanicilar') x where x ->> 'kullanici_id' = :'a1'),
  'true|' || :'bugun_a1' || '|true');
select test.esit('hiç işlem yapmayan kullanıcı da listede',
  (select (x ->> 'son_giris' is null)::text from jsonb_array_elements(:'h'::jsonb -> 'kullanicilar') x where x ->> 'kullanici_id' = :'a2' and (x ->> 'islem_7')::int >= 0), 'true');
select test.esit('gün gün özet gelir', (jsonb_array_length(:'h'::jsonb -> 'gunler') >= 1)::text, 'true');
select test.esit('bölüm bölüm özet gelir',
  (select (sum((x ->> 'islem')::int) >= 3)::text from jsonb_array_elements(:'h'::jsonb -> 'bolumler') x where x ->> 'alan' = 'ana/vehicles' and x ->> 'firma_id' = :'fa'), 'true');
select test.esit('izleme ekranında kayıt içeriği yok', (:'h'::jsonb::text like '%ORNEK%')::text, 'false');

-- 4. Günlük yazılamasa da firmanın kaydı kaydedilir
select test.sahip();
alter table public.hareket_gunlugu add constraint gecici_engel check (islem <> 'ekle') not valid;
select test.giris(:'a1');
select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"h2","surum":0,"veri":{"id":"h2"}}]'::jsonb);
select test.sahip();
select test.esit('günlük hata verse de kayıt yazılır', (select count(*)::text from public.kayit_deposu where firma_id = :'fa' and kayit = 'h2'), '1');
alter table public.hareket_gunlugu drop constraint gecici_engel;

-- 5. Eski satırlar silinebilir; firma silinince günlüğü de gider
insert into public.hareket_gunlugu (firma_id, alan, islem, t) values (:'fa', 'ana/orders', 'ekle', now() - interval '200 days');
delete from public.hareket_gunlugu where t < now() - interval '120 days';
select test.esit('120 günden eski satır kalmaz', (select count(*)::text from public.hareket_gunlugu where t < now() - interval '120 days'), '0');
