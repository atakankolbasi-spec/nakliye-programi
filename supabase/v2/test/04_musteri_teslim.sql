-- v2 müşteri girişi ve teslim kanıtı testleri. 03_takip.sql'in bıraktığı durumdan devam eder.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set a4 a0000000-0000-0000-0000-000000000004
\set a6 a0000000-0000-0000-0000-000000000006
\set a7 a0000000-0000-0000-0000-000000000007
\set b1 b0000000-0000-0000-0000-000000000001
select test.sahip();
insert into auth.users (id, email) values (:'a7', 'aras.ege@example.com');
select id as fa from public.firmalar where kod = 'aras' \gset
select id as r1 from public.seferler where firma_id = :'fa' and no = 1 \gset
select id as o1 from public.siparisler where firma_id = :'fa' and no = 1 \gset
select id as o2 from public.siparisler where firma_id = :'fa' and no = 2 \gset
select id as o3 from public.siparisler where firma_id = :'fa' and no = 3 \gset
select id as m1 from public.musteriler where firma_id = :'fa' and ad = 'Aras Tekstil' \gset
select id as m2 from public.musteriler where firma_id = :'fa' and ad = 'Ege Seramik' \gset
select id as mb from public.musteriler where ad = 'Batum Ticaret' \gset

-- 1. Müşteri hesabı
select test.giris(:'a1');
update public.seferler set arsiv = false where id = :'r1';
update public.siparisler set vade = public.bugun() - 5 where id = :'o1';
select public.uye_ekle(:'a6', 'yeni', 'Aras Tekstil Yetkilisi', 'musteri', array['finans'], true, null);
select public.uye_ekle(:'a7', 'ege', 'Ege Seramik Yetkilisi', 'musteri', '{}', false, null);
select test.esit('müşteri hesabına ekran ve yazma yetkisi verilmez', (select ekranlar::text || yazar::text from public.uyeler where kullanici_id = :'a6'), '{}false');
select test.hata_bekle('başka firmanın müşteri kartı bağlanamaz', format($$select public.musteri_bagla(%L, %L)$$, :'a6', :'mb'), 'gecersiz_kayit');
select test.hata_bekle('müşteri olmayan üyeye kart bağlanamaz', format($$select public.musteri_bagla(%L, %L)$$, :'a2', :'m1'), 'gecersiz_kayit');
select test.hata_bekle('personele müşteri kartı elle de yazılamaz', format($$update public.uyeler set musteri_id = %L where kullanici_id = %L$$, :'m1', :'a2'));
select test.giris(:'a6');
select test.esit('kartı bağlanmamış müşteri sipariş görmez', public.musteri_siparislerim()::text, '[]');
select test.hata_bekle('kartı bağlanmamış müşteri talep gönderemez', $$select public.musteri_talep('Bursa', 'Lyon', public.bugun())$$, 'yetki_yok');
select test.hata_bekle('müşteri kendini karta bağlayamaz', format($$select public.musteri_bagla(%L, %L)$$, :'a6', :'m1'), 'yetki_yok');
select test.giris(:'a1');
select public.musteri_bagla(:'a6', :'m1');
select public.musteri_bagla(:'a7', :'m2');

-- 2. Müşteri yalnız kendi kayıtlarını, yalnız işlevler üzerinden görür
select test.giris(:'a6');
select test.esit('müşteri tablolara doğrudan erişemez', (select (select count(*) from public.siparisler) + (select count(*) from public.seferler) + (select count(*) from public.musteriler)
  + (select count(*) from public.odemeler) + (select count(*) from public.araclar) + (select count(*) from public.teslim_kanitlari) + (select count(*) from public.takip_linkleri))::text, '0');
select test.hata_bekle('müşteri tabloya sipariş yazamaz', format($$insert into public.siparisler (musteri_id, cikis, varis) values (%L, 'Bursa', 'Lyon')$$, :'m1'));
select test.esit('müşteri yalnız kendi siparişini görür', (select string_agg(y ->> 'varis', ',') from jsonb_array_elements(public.musteri_siparislerim()) y), 'Münih');
select test.esit('siparişle birlikte sefer durumu ve plaka gelir', public.musteri_siparislerim() #>> '{0,sefer,plaka}', '34 ABC 123');
select test.esit('müşteriye maliyet, sürücü ve başka müşteri bilgisi gitmez', (public.musteri_siparislerim()::text ~* '52000|maliyet|Ahmet|0532|surucu|Ege Seramik|Ankara')::text, 'false');
select test.esit('borç özeti: sipariş, ödenen, kalan, vadesi geçen', public.musteri_ozetim()::text,
  '[{"bakiye": 2400.00, "odenen": 1000.00, "para_birimi": "EUR", "vadesi_gecen": 2400.00, "siparis_toplami": 3400.00}]');
select test.hata_bekle('müşteri sürücü işlevini kullanamaz', format($$select public.surucu_durum_bildir(%L, 'yolda')$$, :'r1'), 'yetki_yok');
select test.hata_bekle('müşteri takip linki üretemez', format($$select public.takip_linki_olustur(%L)$$, :'r1'), 'yetki_yok');
select test.hata_bekle('müşteri üye ekleyemez', format($$select public.uye_ekle(%L, 'x', 'Xx', 'personel')$$, :'a7'), 'yetki_yok');

-- 3. Sipariş talebi
select public.musteri_talep('  Bursa ', 'Lyon', public.bugun() + 3, 4000, 8, 'Öğleden önce yükleme') as tno \gset
select test.esit('talep sıradaki numarayı alır', :'tno', '4');
select test.esit('talep müşteride görünür', (select y ->> 'talep' || (y ->> 'tutar') || (y ->> 'cikis') from jsonb_array_elements(public.musteri_siparislerim()) y where (y ->> 'no')::int = :tno), 'true0.00Bursa');
select test.hata_bekle('geçmiş tarihli talep reddedilir', $$select public.musteri_talep('Bursa', 'Lyon', public.bugun() - 1)$$, 'gecersiz_kayit');
select test.hata_bekle('eksik güzergâh reddedilir', $$select public.musteri_talep('B', 'Lyon', public.bugun())$$, 'gecersiz_kayit');
select test.hata_bekle('aşırı ağırlık reddedilir', $$select public.musteri_talep('Bursa', 'Lyon', public.bugun(), 999999)$$, 'gecersiz_kayit');
select test.giris(:'a7');
select test.esit('başka müşteri bu talebi görmez', (select string_agg(y ->> 'varis', ',' order by y ->> 'varis') from jsonb_array_elements(public.musteri_siparislerim()) y), 'Ankara,Konya');
select test.esit('ödemesi olmayan müşterinin özeti', public.musteri_ozetim() #>> '{0,bakiye}', '12000.00');
select test.giris(:'a1');
select test.esit('talep firmada fiyatsız, bekleyen sipariş olarak görünür', (select durum || tutar::text || (ek ->> 'talep') || (musteri_id = :'m1')::text from public.siparisler where no = :tno), 'bekliyor0.00truetrue');
select test.esit('talep etkinlik kaydına müşteri adına yazılır', (select kullanici_id::text from public.etkinlik e join public.siparisler s on s.id = e.kayit_id where s.no = :tno and e.islem = 'ekledi'), :'a6');
select test.anonim();
select test.hata_bekle('girişsiz kişi müşteri işlevlerini kullanamaz', 'select public.musteri_siparislerim()');
select test.hata_bekle('girişsiz kişi talep gönderemez', $$select public.musteri_talep('Bursa', 'Lyon', public.bugun())$$);

-- 4. Teslim kanıtı
select test.giris(:'a4');
select test.hata_bekle('başka firmanın dosya yolu reddedilir', format($$select public.surucu_teslim_kaydet(%L, %L, 'Hans Müller', '', array['00000000-0000-0000-0000-000000000000/teslim/a.jpg'])$$, :'r1', :'o1'), 'gecersiz_kayit');
select test.hata_bekle('dosya yolunda üst klasöre çıkılamaz', format($$select public.surucu_teslim_kaydet(%L, %L, 'Hans Müller', '', array[%L])$$, :'r1', :'o1', :'fa' || '/../x.jpg'), 'gecersiz_kayit');
select test.hata_bekle('teslim alan adı zorunlu', format($$select public.surucu_teslim_kaydet(%L, %L, ' ')$$, :'r1', :'o1'), 'gecersiz_kayit');
select test.hata_bekle('seferde olmayan sipariş teslim edilemez', format($$select public.surucu_teslim_kaydet(%L, %L, 'Hans Müller')$$, :'r1', :'o3'), 'gecersiz_kayit');
select public.surucu_teslim_kaydet(:'r1', :'o1', ' Hans Müller ', 'Hasarsız', array[:'fa' || '/teslim/sf1/foto-1.jpg', :'fa' || '/teslim/sf1/foto-2.png'], :'fa' || '/teslim/sf1/imza.png') as k1 \gset
select test.hata_bekle('aynı sipariş ikinci kez teslim edilemez', format($$select public.surucu_teslim_kaydet(%L, %L, 'Hans Müller')$$, :'r1', :'o1'), 'zaten_var');
select test.esit('sürücü teslim kanıtı tablosunu okuyamaz', (select count(*) from public.teslim_kanitlari)::text, '0');
select test.giris(:'a1');
select test.esit('teslim edilen sipariş "teslim" olur; sefer açık kalır', (select durum from public.siparisler where id = :'o1') || ',' || (select durum from public.seferler where id = :'r1'), 'teslim,yuklendi');
select test.esit('teslim kanıtı firmada görünür', (select teslim_alan || cardinality(fotograflar)::text || (olusturan = :'a4')::text from public.teslim_kanitlari where id = :'k1'), 'Hans Müller2true');
select test.hata_bekle('teslim kanıtı elle değiştirilemez', $$update public.teslim_kanitlari set teslim_alan = 'Başkası'$$, 'permission denied');
select test.giris(:'a6');
select test.esit('müşteri teslim alanı ve kanıt sayısını görür', (select (y #>> '{teslim,teslim_alan}') || (y #>> '{teslim,fotograf}') || (y #>> '{teslim,imza}') || (y ->> 'durum') from jsonb_array_elements(public.musteri_siparislerim()) y where (y ->> 'no') = '1'), 'Hans Müller2trueteslim');
select test.hata_bekle('müşteri teslim kaydedemez', format($$select public.surucu_teslim_kaydet(%L, %L, 'Sahte')$$, :'r1', :'o2'), 'yetki_yok');
select test.giris(:'b1');
select test.esit('başka firma teslim kanıtını göremez', (select count(*) from public.teslim_kanitlari)::text, '0');
select test.giris(:'a4');
select public.surucu_teslim_kaydet(:'r1', :'o2', 'Mehmet Kaya');
select test.giris(:'a1');
select test.esit('son yük de teslim edilince sefer "teslim" olur', (select durum from public.seferler where id = :'r1'), 'teslim');
select test.giris(:'a4');
select test.hata_bekle('teslim edilmiş seferde yeniden teslim kaydedilemez', format($$select public.surucu_teslim_kaydet(%L, %L, 'Mehmet Kaya')$$, :'r1', :'o2'), 'gecersiz_kayit');

-- 5. Kapatılan hesap ve durdurulan firma
select test.giris(:'a1');
select public.uye_guncelle(:'a7', 'Ege Seramik Yetkilisi', 'musteri', '{}', false, null, false);
select public.uye_guncelle(:'a7', 'Ege Seramik Yetkilisi', 'personel', array['siparisler'], false, null, true);
select test.esit('rolü değişen üyenin müşteri kartı bağı kalkar', coalesce((select musteri_id::text from public.uyeler where kullanici_id = :'a7'), 'bos'), 'bos');
select public.uye_guncelle(:'a7', 'Ege Seramik Yetkilisi', 'musteri', '{}', false, null, false);
select test.giris(:'a7');
select test.esit('kapatılan müşteri hesabı sipariş görmez', public.musteri_siparislerim()::text || public.musteri_ozetim()::text, '[][]');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.giris(:'a6');
select test.esit('durdurulan firmada müşteri siparişlerini görür', jsonb_array_length(public.musteri_siparislerim())::text, '2');
select test.hata_bekle('durdurulan firmada talep gönderilemez', $$select public.musteri_talep('Bursa', 'Lyon', public.bugun())$$, 'yetki_yok');
