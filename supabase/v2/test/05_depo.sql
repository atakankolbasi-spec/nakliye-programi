-- Kayıt deposu testleri: firma ayrımı, ekran yetkisi, çakışma, silme.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set a4 a0000000-0000-0000-0000-000000000004
\set b1 b0000000-0000-0000-0000-000000000001
\set g1 c0000000-0000-0000-0000-000000000001
select test.giris(:'p');
select id as fa from public.firmalar where kod = 'aras' \gset
select id as fb from public.firmalar where kod = 'batum' \gset
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select public.platform_firma_guncelle(:'fb', p_durum => 'etkin');
select test.giris(:'a1');
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, null, true);
select public.uye_guncelle(:'a3', 'Aslı Aras', 'personel', array['finans'], false, null, true);
select public.uye_guncelle(:'a4', 'Ahmet Aras', 'surucu', '{}', false, null, true);
\set yaz 'select public.depo_yaz(%L::jsonb)'

-- 0. Yeni firmanın deposu hazır gelir
select test.esit('yeni firmada MERKEZ şubesi ve sürüm satırı hazırdır',
  (select string_agg(x->>'alan' || '|' || (x->>'kayit'), ',' order by x->>'alan', x->>'kayit') from jsonb_array_elements(public.depo_oku()) x),
  'ana|#tum,ana/branches|#sira,ana/branches|b1');

-- 1. Girişsiz ve üye olmayan
select test.anonim();
select test.hata_bekle('girişsiz: depo okunamaz', 'select public.depo_oku()', 'permission denied');
select test.hata_bekle('girişsiz: depoya yazılamaz', $$select public.depo_yaz('[]')$$, 'permission denied');
select test.giris(:'g1');
select test.esit('üye olmayan hiçbir şey görmez', public.depo_oku()::text, '[]');
select test.hata_bekle('üye olmayan yazamaz', $$select public.depo_yaz('[]')$$, 'yetki_yok');
select test.hata_bekle('tabloya doğrudan erişilemez', 'select count(*) from public.kayit_deposu', 'permission denied');

-- 2. Yönetici yazar ve okur
select test.giris(:'a1');
select test.esit('ilk yazma sürüm 1 verir',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"o1","surum":0,"veri":{"id":"o1","code":"S-1"}},
                     {"alan":"ana/orders","kayit":"#sira","surum":0,"veri":["o1"]},
                     {"alan":"ana/customers","kayit":"c1","surum":0,"veri":{"id":"c1","name":"ACME"}},
                     {"alan":"ana/expenses","kayit":"e1","surum":0,"veri":{"id":"e1","amount":100}},
                     {"alan":"ana/vehicles","kayit":"v1","surum":0,"veri":{"id":"v1","plate":"34 ABC 01"}},
                     {"alan":"mrn","kayit":"#tum","surum":0,"veri":[]},
                     {"alan":"ana","kayit":"#tum","surum":1,"veri":{"version":1,"companyId":"demo-a","not":"x"}}]')->'surumler'->0->>'surum'), '1');
select test.esit('yönetici yazdığı 6 yeni satırı ve hazır gelen 3 satırı okur', jsonb_array_length(public.depo_oku())::text, '9');
select test.esit('aynı kayıt ikinci kez yazılınca sürüm 2 olur',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"o1","surum":1,"veri":{"id":"o1","code":"S-1","weight":5}}]')->'surumler'->0->>'surum'), '2');
select test.esit('eski sürümle yazma çakışma döner',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"o1","surum":1,"veri":{"id":"o1","code":"ESKİ"}}]')->'cakisma'->0->>'kayit'), 'o1');
select test.esit('çakışmada kayıt değişmez',
  (select x->'veri'->>'weight' from jsonb_array_elements(public.depo_oku()) x where x->>'kayit' = 'o1'), '5');
select test.esit('çakışan toplu yazma çakışma döner',
  (public.depo_yaz('[{"alan":"ana/customers","kayit":"c9","surum":0,"veri":{"id":"c9"}},
                     {"alan":"ana/orders","kayit":"o1","surum":1,"veri":{"id":"o1"}}]') ? 'cakisma')::text, 'true');
select test.esit('çakışan toplu yazmada diğer kayıtlar da yazılmaz',
  (select count(*) from jsonb_array_elements(public.depo_oku()) x where x->>'kayit' = 'c9')::text, '0');
select test.esit('var olan kayıt yeni diye yazılamaz (sürüm 0)',
  (public.depo_yaz('[{"alan":"ana/customers","kayit":"c1","surum":0,"veri":{"id":"c1","name":"ÜSTÜNE"}}]') ? 'cakisma')::text, 'true');
select test.esit('sıra satırı sürüme bakmadan yazılır',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"#sira","surum":99,"veri":["o1","o2"]}]') ? 'surumler')::text, 'true');
select test.esit('işlem geçmişi sürüme bakmadan yazılır',
  (public.depo_yaz('[{"alan":"ana/activity","kayit":"#tum","surum":42,"veri":[{"text":"x"}]}]') ? 'surumler')::text, 'true');
select test.hata_bekle('dizi olmayan değişiklik reddedilir', $$select public.depo_yaz('{"alan":"x"}')$$, 'gecersiz_kayit');
select test.hata_bekle('geçersiz alan adı reddedilir', $$select public.depo_yaz('[{"alan":"a b","kayit":"k","surum":0,"veri":1}]')$$, 'gecersiz_kayit');
select test.hata_bekle('sürümsüz değişiklik reddedilir', $$select public.depo_yaz('[{"alan":"mrn","kayit":"k","veri":1}]')$$, 'gecersiz_kayit');
select test.hata_bekle('eksi sürüm reddedilir', $$select public.depo_yaz('[{"alan":"mrn","kayit":"k","surum":-1,"veri":1}]')$$, 'gecersiz_kayit');

-- 3. Başka firma hiçbir şey görmez, yazdığı kendi firmasına gider
select test.giris(:'b1');
select test.esit('başka firmanın yöneticisi yalnızca kendi hazır satırlarını görür', jsonb_array_length(public.depo_oku())::text, '3');
select test.esit('aynı kimlikle yazdığı kayıt kendi firmasında yeni kayıttır',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"o1","surum":0,"veri":{"id":"o1","code":"BATUM"}}]')->'surumler'->0->>'surum'), '1');
select test.giris(:'a1');
select test.esit('Aras kaydı Batum yazmasından etkilenmez',
  (select x->'veri'->>'code' from jsonb_array_elements(public.depo_oku()) x where x->>'alan' = 'ana/orders' and x->>'kayit' = 'o1'), 'S-1');
select test.esit('Aras yöneticisi Batum kaydını görmez',
  (select count(*) from jsonb_array_elements(public.depo_oku()) x where x->'veri'->>'code' = 'BATUM')::text, '0');

-- 4. Personel: yalnızca yetkili ekranların listeleri
select test.giris(:'a2');
select test.esit('sipariş+müşteri personeli gider ve araç listesini görmez',
  (select string_agg(distinct x->>'alan', ',' order by x->>'alan') from jsonb_array_elements(public.depo_oku()) x),
  'ana,ana/activity,ana/branches,ana/customers,ana/orders');
select test.esit('yazma yetkili personel sipariş yazar',
  (public.depo_yaz('[{"alan":"ana/orders","kayit":"o2","surum":0,"veri":{"id":"o2"}}]') ? 'surumler')::text, 'true');
select test.hata_bekle('personel yetkisi olmayan listeye yazamaz', $$select public.depo_yaz('[{"alan":"ana/expenses","kayit":"e2","surum":0,"veri":{"id":"e2"}}]')$$, 'yetki_yok');
select test.hata_bekle('personel araç ekleyemez', $$select public.depo_yaz('[{"alan":"ana/vehicles","kayit":"v2","surum":0,"veri":{"id":"v2"}}]')$$, 'yetki_yok');
select test.hata_bekle('personel tanımsız alana yazamaz', $$select public.depo_yaz('[{"alan":"gizli","kayit":"k","surum":0,"veri":1}]')$$, 'yetki_yok');
select test.hata_bekle('yetkisiz tek satır bütün yazmayı durdurur', $$select public.depo_yaz('[{"alan":"ana/orders","kayit":"o3","surum":0,"veri":{"id":"o3"}},{"alan":"ana/expenses","kayit":"e3","surum":0,"veri":{"id":"e3"}}]')$$, 'yetki_yok');
select test.giris(:'a3');
select test.esit('finans personeli giderleri ve siparişleri görür, müşteri kartını da',
  (select string_agg(distinct x->>'alan', ',' order by x->>'alan') from jsonb_array_elements(public.depo_oku()) x),
  'ana,ana/activity,ana/branches,ana/customers,ana/expenses,ana/orders');
select test.hata_bekle('yalnızca okuyan personel yazamaz', $$select public.depo_yaz('[{"alan":"ana/expenses","kayit":"e2","surum":0,"veri":{"id":"e2"}}]')$$, 'yetki_yok');
select test.hata_bekle('yalnızca okuyan personel işlem geçmişine de yazamaz', $$select public.depo_yaz('[{"alan":"ana/activity","kayit":"#tum","surum":0,"veri":[]}]')$$, 'yetki_yok');
select test.giris(:'a4');
select test.esit('sürücü depoyu göremez', public.depo_oku()::text, '[]');
select test.hata_bekle('sürücü depoya yazamaz', $$select public.depo_yaz('[{"alan":"ana/activity","kayit":"#tum","surum":0,"veri":[]}]')$$, 'yetki_yok');

-- 4b. Durum özeti
select test.giris(:'g1');
select test.esit('üye olmayanın durumu boştur', coalesce(public.depo_durum()::text, 'yok'), 'yok');
select test.giris(:'a1');
select test.esit('yönetici bütün listeleri yazabilir', jsonb_array_length(public.depo_durum()->'yazilan')::text, '16');
select test.esit('durum firma kodunu ve rolü verir', (public.depo_durum()->'firma'->>'kod') || (public.depo_durum()->'uye'->>'rol'), 'arasyonetici');
select test.giris(:'a2');
select test.esit('personel yalnızca yetkili listeleri yazar', (select string_agg(x, ',' order by x) from jsonb_array_elements_text(public.depo_durum()->'yazilan') x),
  'ana/activity,ana/customers,ana/orders,ana/routeDetails');
select test.giris(:'a3');
select test.esit('okuyan personelin yazabildiği liste yoktur', (public.depo_durum()->'yazilan')::text, '[]');
select test.esit('okuyan personel finans listelerini okur', ((public.depo_durum()->'okunan') ? 'ana/expenses')::text || ((public.depo_durum()->'okunan') ? 'ana/vehicles')::text, 'truefalse');
select test.giris(:'a4');
select test.esit('sürücü hiçbir listeyi okuyamaz', (public.depo_durum()->'okunan')::text, '[]');

-- 5. Silme ve kapatılan üye
select test.giris(:'a1');
select test.esit('silme kabul edilir',
  (public.depo_yaz('[{"alan":"ana/customers","kayit":"c1","surum":1,"veri":null}]') ? 'surumler')::text, 'true');
select test.esit('silinen kayıt okunmaz',
  (select count(*) from jsonb_array_elements(public.depo_oku()) x where x->>'kayit' = 'c1')::text, '0');
select test.esit('olmayan kaydı eski sürümle silmek çakışmadır',
  (public.depo_yaz('[{"alan":"ana/customers","kayit":"c1","surum":1,"veri":null}]') ? 'cakisma')::text, 'true');
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, null, false);
select test.giris(:'a2');
select test.esit('kapatılan personel hiçbir şey görmez', public.depo_oku()::text, '[]');
select test.hata_bekle('kapatılan personel yazamaz', $$select public.depo_yaz('[{"alan":"ana/orders","kayit":"o4","surum":0,"veri":{"id":"o4"}}]')$$, 'yetki_yok');

-- 6. Durdurulan firma: okur, yazamaz
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.giris(:'a1');
select test.esit('durdurulan firmanın yöneticisi kayıtlarını görür', (jsonb_array_length(public.depo_oku()) > 0)::text, 'true');
select test.hata_bekle('durdurulan firma yazamaz', $$select public.depo_yaz('[{"alan":"ana/orders","kayit":"o5","surum":0,"veri":{"id":"o5"}}]')$$, 'yetki_yok');
