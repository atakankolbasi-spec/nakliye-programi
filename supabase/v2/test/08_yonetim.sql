-- Program sahibi paneli ve site asistanı testleri: ziyaretçi yalnızca kendi sohbetini görür,
-- panel verisini yalnızca program sahibi görür, firma yöneticisi göremez.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set z1 d0000000-0000-0000-0000-000000000001
\set z2 d0000000-0000-0000-0000-000000000002
\set z3 d0000000-0000-0000-0000-000000000003
select test.giris(:'p');
select id as fa from public.firmalar where kod = 'aras' \gset
select id as fb from public.firmalar where kod = 'batum' \gset

-- 1. Ziyaretçi (girişsiz) sohbeti
select test.anonim();
select test.esit('asistan ayarı girişsiz okunur', public.asistan_ayar() ->> 'acik', 'true');
select test.esit('ziyaretçi yazar; asistan açık döner', public.sohbet_yaz(:'z1', 'm', '  Fiyatlar nedir?  ', 'tr') ->> 'asistan', 'true');
select public.sohbet_yaz(:'z1', 'a', '1 aylık 50 €.');
select public.sohbet_yaz(:'z2', 'm', 'Hello', 'en');
select test.esit('ziyaretçi kendi sohbetini okur', jsonb_array_length(public.sohbet_oku(:'z1') -> 'mesajlar')::text, '2');
select test.esit('mesaj kırpılarak saklanır', public.sohbet_oku(:'z1') -> 'mesajlar' -> 0 ->> 'metin', 'Fiyatlar nedir?');
select test.esit('yalnızca sonrakiler istenebilir', jsonb_array_length(public.sohbet_oku(:'z1', (public.sohbet_oku(:'z1') -> 'mesajlar' -> 0 ->> 'id')::bigint) -> 'mesajlar')::text, '1');
select test.esit('bilinmeyen sohbet boş döner', jsonb_array_length(public.sohbet_oku(:'z3') -> 'mesajlar')::text, '0');
select test.hata_bekle('ziyaretçi program sahibi gibi yazamaz', format($$select public.sohbet_yaz(%L, 'y', 'sahte')$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('boş mesaj yazılamaz', format($$select public.sohbet_yaz(%L, 'm', '   ')$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('ziyaretçi sohbet tablosunu okuyamaz', 'select count(*) from public.sohbet_mesaj', 'permission denied');
select test.hata_bekle('ziyaretçi kişi tablosunu okuyamaz', 'select count(*) from public.sohbet_kisi', 'permission denied');
select test.hata_bekle('ziyaretçi sohbet tablosuna doğrudan yazamaz', format($$insert into public.sohbet_mesaj (zid, kim, metin) values (%L, 'y', 'x')$$, :'z1'), 'permission denied');
select test.hata_bekle('ziyaretçi program sahibi yanıtı yazamaz', format($$select public.platform_sohbet_yanit(%L, 'x')$$, :'z1'));
select test.hata_bekle('ziyaretçi özeti göremez', 'select public.platform_ozet()');
select test.hata_bekle('ziyaretçi asistan ayarını değiştiremez', $$select public.platform_asistan_ayar_yaz(false, '', '')$$);
select test.hata_bekle('ad olmadan iletişim bırakılamaz', format($$select public.sohbet_iletisim(%L, ' ', '0500 000 00 00')$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('telefon ya da e-posta gerekir', format($$select public.sohbet_iletisim(%L, 'Deniz', null)$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('bozuk telefon kabul edilmez', format($$select public.sohbet_iletisim(%L, 'Deniz', 'abc')$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('bozuk e-posta kabul edilmez', format($$select public.sohbet_iletisim(%L, 'Deniz', null, 'deniz')$$, :'z1'), 'gecersiz_kayit');
select public.sohbet_iletisim(:'z1', ' Deniz Örnek ', '+90 500 000 00 00', 'deniz@ornek.test', 'Örnek Lojistik');

-- 2. Firma yöneticisi panel verisini göremez
select test.giris(:'a1');
select test.esit('firma yöneticisi sohbetleri göremez', (select count(*) from public.sohbet_kisi)::text, '0');
select test.esit('firma yöneticisi mesajları göremez', (select count(*) from public.sohbet_mesaj)::text, '0');
select test.esit('firma yöneticisi ödemeleri göremez', (select count(*) from public.platform_odemeler)::text, '0');
select test.esit('firma yöneticisi ayarı tablodan göremez', (select count(*) from public.platform_ayar)::text, '0');
select test.hata_bekle('firma yöneticisi özeti alamaz', 'select public.platform_ozet()', 'yetki_yok');
select test.hata_bekle('firma yöneticisi sohbete yanıt yazamaz', format($$select public.platform_sohbet_yanit(%L, 'x')$$, :'z1'), 'yetki_yok');
select test.hata_bekle('firma yöneticisi ödeme yazamaz', format($$select public.platform_odeme_ekle(%L, public.bugun(), 50, 'EUR', '1ay')$$, :'fa'), 'yetki_yok');
select test.hata_bekle('firma yöneticisi not yazamaz', format($$select public.platform_firma_not_yaz(%L, 'x', null, null, null)$$, :'fa'), 'yetki_yok');
select test.hata_bekle('firma yöneticisi sohbet silemez', format($$select public.platform_sohbet_sil(%L)$$, :'z1'), 'yetki_yok');
select test.hata_bekle('firma yöneticisi asistanı kapatamaz', $$select public.platform_asistan_ayar_yaz(false, '', '')$$, 'yetki_yok');
select test.hata_bekle('firma yöneticisi tabloya doğrudan ödeme yazamaz', format($$insert into public.platform_odemeler (firma_id, tutar, sure) values (%L, 1, '1ay')$$, :'fa'), 'permission denied');

-- 3. Program sahibi sohbetleri görür ve yanıtlar
select test.giris(:'p');
select test.esit('program sahibi bütün sohbetleri görür', (select count(*) from public.sohbet_kisi)::text, '2');
select test.esit('iletişim bilgisi kaydedildi', (select ad || '|' || telefon || '|' || eposta || '|' || firma from public.sohbet_kisi where zid = :'z1'), 'Deniz Örnek|+90 500 000 00 00|deniz@ornek.test|Örnek Lojistik');
select test.esit('okunmamış: mesaj + iletişim', (select okunmamis::text from public.sohbet_kisi where zid = :'z1'), '2');
select test.esit('dil saklanır', (select dil from public.sohbet_kisi where zid = :'z2'), 'en');
select test.esit('özet okunmamış sohbeti sayar', (public.platform_ozet() ->> 'okunmamis'), '2');
select public.platform_sohbet_yanit(:'z1', 'Merhaba, sizi arayacağım.') > 0 as yanit \gset
select test.esit('yanıttan sonra okunmamış sıfırlanır ve asistan susar', (select okunmamis::text || '|' || asistan::text from public.sohbet_kisi where zid = :'z1'), '0|false');
select test.hata_bekle('boş yanıt yazılamaz', format($$select public.platform_sohbet_yanit(%L, ' ')$$, :'z1'), 'gecersiz_kayit');
select test.hata_bekle('olmayan sohbete yanıt yazılamaz', format($$select public.platform_sohbet_yanit(%L, 'x')$$, :'z3'), 'gecersiz_kayit');
select public.platform_sohbet_guncelle(:'z2', p_arsiv => true, p_notu => ' ilgilenildi ', p_okundu => true);
select test.esit('arşiv, not ve okundu kaydedilir', (select arsiv::text || '|' || notu || '|' || okunmamis::text from public.sohbet_kisi where zid = :'z2'), 'true|ilgilenildi|0');
select public.platform_sohbet_guncelle(:'z1', p_asistan => true);
select test.esit('asistan yeniden açılabilir; diğer alanlar değişmez', (select asistan::text || '|' || arsiv::text from public.sohbet_kisi where zid = :'z1'), 'true|false');

select test.anonim();
select test.esit('ziyaretçi program sahibinin yanıtını görür', (select string_agg(m ->> 'kim', '') from jsonb_array_elements(public.sohbet_oku(:'z1') -> 'mesajlar') m), 'may');
select public.sohbet_yaz(:'z2', 'm', 'Are you there?', 'en');
select test.giris(:'p');
select test.esit('yeni mesaj arşivden çıkarır', (select arsiv::text || '|' || okunmamis::text from public.sohbet_kisi where zid = :'z2'), 'false|1');

-- 4. Asistan ayarı
select public.platform_asistan_ayar_yaz(false, ' Kampanya: ilk ay ücretsiz. ', ' Merhaba! ');
select test.anonim();
select test.esit('ayar herkese yansır', public.asistan_ayar() ->> 'acik' || '|' || (public.asistan_ayar() ->> 'ek_bilgi') || '|' || (public.asistan_ayar() ->> 'karsilama'), 'false|Kampanya: ilk ay ücretsiz.|Merhaba!');
select test.giris(:'p');
select public.platform_asistan_ayar_yaz(true, '', '');

-- 5. Ödeme defteri, firma notu, özet
select public.platform_odeme_ekle(:'fa', public.bugun(), 250, 'EUR', '6ay', ' havale ') as o1 \gset
select public.platform_odeme_ekle(:'fa', public.bugun() - 40, 50, 'EUR', '1ay') as o2 \gset
select public.platform_odeme_ekle(:'fb', public.bugun(), 3000, 'EUR', 'sinirsiz') as o3 \gset
select test.hata_bekle('sıfır tutar yazılamaz', format($$select public.platform_odeme_ekle(%L, public.bugun(), 0, 'EUR', '1ay')$$, :'fa'), 'gecersiz_kayit');
select test.hata_bekle('bilinmeyen para birimi yazılamaz', format($$select public.platform_odeme_ekle(%L, public.bugun(), 5, 'GBP', '1ay')$$, :'fa'), 'gecersiz_kayit');
select test.hata_bekle('ileri tarihli ödeme yazılamaz', format($$select public.platform_odeme_ekle(%L, public.bugun() + 5, 5, 'EUR', '1ay')$$, :'fa'), 'gecersiz_kayit');
select test.hata_bekle('olmayan firmaya ödeme yazılamaz', $$select public.platform_odeme_ekle(gen_random_uuid(), public.bugun(), 5, 'EUR', '1ay')$$, 'gecersiz_kayit');
select test.esit('ödeme notu kırpılır', (select notu from public.platform_odemeler where id = :'o1'), 'havale');
select public.platform_firma_not_yaz(:'fa', ' Ayşe Aras ', '0500 000 00 00', null, ' Yılbaşında aranacak ');
select public.platform_firma_not_yaz(:'fa', 'Ayşe Aras', '0500 000 00 00', 'ayse@ornek.test', 'Arandı');
select test.esit('firma notu güncellenir, tek satır kalır', (select count(*)::text || '|' || notu || '|' || eposta from public.platform_firma_notu group by notu, eposta), '1|Arandı|ayse@ornek.test');
select test.hata_bekle('olmayan firmaya not yazılamaz', $$select public.platform_firma_not_yaz(gen_random_uuid(), 'x', null, null, null)$$, 'gecersiz_kayit');
select test.esit('özet her firmayı döner', jsonb_array_length(public.platform_ozet() -> 'firmalar')::text, (select count(*)::text from public.firmalar));
select test.esit('özet ödeme toplamını verir', (select (f -> 'odeme' ->> 'EUR')::numeric::text from jsonb_array_elements(public.platform_ozet() -> 'firmalar') f where f ->> 'id' = :'fa'), '300.00');
select test.esit('özet son ödeme tarihini verir', (select f ->> 'son_odeme' from jsonb_array_elements(public.platform_ozet() -> 'firmalar') f where f ->> 'id' = :'fb'), public.bugun()::text);
select test.esit('özet kullanıcı sayısını verir', (select f ->> 'uye' from jsonb_array_elements(public.platform_ozet() -> 'firmalar') f where f ->> 'id' = :'fa'), (select count(*)::text from public.uyeler where firma_id = :'fa' and etkin));
select test.esit('özette kayıt içeriği yoktur', (select bool_or(f ? 'veri')::text from jsonb_array_elements(public.platform_ozet() -> 'firmalar') f), 'false');
select public.platform_odeme_sil(:'o2');
select test.esit('ödeme silinir', (select count(*)::text from public.platform_odemeler where firma_id = :'fa'), '1');
select test.hata_bekle('olmayan ödeme silinemez', format($$select public.platform_odeme_sil(%L)$$, :'o2'), 'gecersiz_kayit');

-- 6. Taşkın koruması ve silme
select test.sahip();
insert into public.sohbet_mesaj (zid, kim, metin) select :'z2', 'm', 'x' from generate_series(1, 160);
select test.anonim();
select test.hata_bekle('bir sohbette günlük mesaj sınırı', format($$select public.sohbet_yaz(%L, 'm', 'bir daha')$$, :'z2'), 'cok_fazla');
select test.esit('sınır başka sohbeti etkilemez', (public.sohbet_yaz(:'z1', 'm', 'devam') ->> 'asistan'), 'true');
select test.giris(:'p');
select public.platform_sohbet_sil(:'z2');
select test.esit('sohbet mesajlarıyla birlikte silinir', (select count(*)::text from public.sohbet_mesaj where zid = :'z2'), '0');
select test.hata_bekle('olmayan sohbet silinemez', format($$select public.platform_sohbet_sil(%L)$$, :'z2'), 'gecersiz_kayit');
select test.esit('firmaların kayıtları ve üyeleri yerinde', (select (count(*) > 0)::text from public.uyeler), 'true');
