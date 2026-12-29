-- v2 takip linki testleri. 02_kayitlar.sql'in bıraktığı durumdan devam eder (Aras firması durdurulmuş halde).
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set a4 a0000000-0000-0000-0000-000000000004
\set b1 b0000000-0000-0000-0000-000000000001
select test.sahip();
select id as fa from public.firmalar where kod = 'aras' \gset
select id as r1 from public.seferler where firma_id = :'fa' and no = 1 \gset
select id as o1 from public.siparisler where firma_id = :'fa' and no = 1 \gset
select id as o2 from public.siparisler where firma_id = :'fa' and no = 2 \gset
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');

-- İkinci bir yük: parsiyelde müşteri yalnız kendi yükünü görmeli.
select test.giris(:'a1');
insert into public.sefer_siparisleri (sefer_id, siparis_id, bosaltma_sira) values (:'r1', :'o2', 2);
select public.takip_linki_olustur(:'r1') as k1 \gset
select public.takip_linki_olustur(:'r1', :'o2', 7) as k2 \gset
select test.esit('kod 64 harf ve rastgele', (length(:'k1') = 64 and :'k1' <> :'k2')::text, 'true');
select test.hata_bekle('seferde olmayan sipariş için link üretilemez', format($$select public.takip_linki_olustur(%L, gen_random_uuid())$$, :'r1'), 'gecersiz_kayit');
select test.hata_bekle('geçerlilik 1–90 gün olmalı', format($$select public.takip_linki_olustur(%L, null, 400)$$, :'r1'), 'gecersiz_kayit');
select test.hata_bekle('olmayan sefer için link üretilemez', $$select public.takip_linki_olustur(gen_random_uuid())$$, 'yetki_yok');

-- Girişsiz kişi: yalnız kodla, yalnız sınırlı bilgi
select test.anonim();
select test.esit('linki bilen girişsiz kişi seferi görür', public.takip_bilgisi(:'k1') ->> 'firma', 'Aras Nakliyat');
select test.esit('seferin bütün yükleri sırayla gelir', (select string_agg(y ->> 'varis', ',') from jsonb_array_elements(public.takip_bilgisi(:'k1') -> 'yukler') y), 'Münih,Ankara');
select test.esit('siparişe özel linkte yalnız o yük gelir', (select string_agg(y ->> 'varis', ',') from jsonb_array_elements(public.takip_bilgisi(:'k2') -> 'yukler') y), 'Ankara');
select test.esit('fiyat, maliyet, müşteri ve sürücü bilgisi verilmez', (public.takip_bilgisi(:'k1')::text ~* '3400|12000|52000|tutar|maliyet|Aras Tekstil|Ege Seramik|Ahmet|0532|musteri|surucu')::text, 'false');
select test.esit('yanlış kod boş döner', coalesce(public.takip_bilgisi(repeat('a', 64))::text, 'bos'), 'bos');
select test.esit('kısa ya da boş kod boş döner', coalesce(public.takip_bilgisi('')::text, 'bos') || coalesce(public.takip_bilgisi(null)::text, 'bos'), 'bosbos');
select test.hata_bekle('girişsiz kişi link tablosunu okuyamaz', 'select count(*) from public.takip_linkleri');
select test.hata_bekle('girişsiz kişi link üretemez', format($$select public.takip_linki_olustur(%L)$$, :'r1'));
select test.hata_bekle('girişsiz kişi link iptal edemez', format($$select public.takip_linki_iptal(%L)$$, :'k1'));

-- Yetkiler
select test.giris(:'a3');
select test.hata_bekle('salt okunur personel link üretemez', format($$select public.takip_linki_olustur(%L)$$, :'r1'), 'yetki_yok');
select test.esit('sefer ekranını görmeyen personel linkleri göremez', (select count(*) from public.takip_linkleri)::text, '0');
select test.giris(:'a4');
select test.hata_bekle('sürücü link üretemez', format($$select public.takip_linki_olustur(%L)$$, :'r1'), 'yetki_yok');
select test.giris(:'b1');
select test.hata_bekle('başka firma bu sefer için link üretemez', format($$select public.takip_linki_olustur(%L)$$, :'r1'), 'yetki_yok');
select test.hata_bekle('başka firma linki iptal edemez', format($$select public.takip_linki_iptal(%L)$$, :'k1'), 'gecersiz_kayit');
select test.esit('başka firma linkleri göremez', (select count(*) from public.takip_linkleri)::text, '0');

-- İptal, süre, arşiv, durdurma
select test.giris(:'a1');
select test.esit('yönetici linkleri görür', (select count(*) from public.takip_linkleri)::text, '2');
select public.takip_linki_iptal(:'k2');
select test.anonim();
select test.esit('iptal edilen link çalışmaz', coalesce(public.takip_bilgisi(:'k2')::text, 'bos'), 'bos');
select test.sahip();
update public.takip_linkleri set son_gecerlilik = now() - interval '1 minute' where kod = :'k1';
select test.anonim();
select test.esit('süresi dolan link çalışmaz', coalesce(public.takip_bilgisi(:'k1')::text, 'bos'), 'bos');
select test.sahip();
update public.takip_linkleri set son_gecerlilik = now() + interval '1 day' where kod = :'k1';
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.anonim();
select test.esit('durdurulan firmanın linki çalışmaz', coalesce(public.takip_bilgisi(:'k1')::text, 'bos'), 'bos');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select test.giris(:'a1');
update public.seferler set arsiv = true where id = :'r1';
select test.anonim();
select test.esit('arşivlenen seferin linki çalışmaz', coalesce(public.takip_bilgisi(:'k1')::text, 'bos'), 'bos');
