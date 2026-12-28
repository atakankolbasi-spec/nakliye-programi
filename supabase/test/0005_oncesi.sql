-- 0005'ten ÖNCE çalışır: eski düzende iki firmaya sefer ve yük ekler.
-- 0005'in bu kayıtları bozmadan numaraladığı belgeler.sql içinde denetlenir.
\set e1 e1000000-0000-0000-0000-0000000000ff
\set e2 e2000000-0000-0000-0000-0000000000ff
insert into public.firmalar (id, ad) values (:'e1', 'Eski Bir Nakliyat'), (:'e2', 'Eski İki Lojistik');
insert into public.cariler (id, firma_id, tur, unvan) values
  ('e1000000-0000-0000-0000-0000000000c1', :'e1', 'musteri', 'Eski Müşteri Bir'), ('e2000000-0000-0000-0000-0000000000c1', :'e2', 'musteri', 'Eski Müşteri İki');
insert into public.araclar (id, firma_id, tur, plaka) values
  ('e1000000-0000-0000-0000-0000000000a1', :'e1', 'cekici', '01 ESK 01'), ('e2000000-0000-0000-0000-0000000000a1', :'e2', 'cekici', '02 ESK 02');
insert into public.suruculer (id, firma_id, ad) values
  ('e1000000-0000-0000-0000-0000000000d1', :'e1', 'Eski Sürücü Bir'), ('e2000000-0000-0000-0000-0000000000d1', :'e2', 'Eski Sürücü İki');
insert into public.sefer_sayaclari (firma_id, son) values (:'e1', 1002), (:'e2', 1001);
insert into public.seferler (id, firma_id, sira, tur, cekici_id, surucu_id) values
  ('e1000000-0000-0000-0000-000000000002', :'e1', 1002, 'yurtici', 'e1000000-0000-0000-0000-0000000000a1', 'e1000000-0000-0000-0000-0000000000d1'),
  ('e1000000-0000-0000-0000-000000000001', :'e1', 1001, 'yurtici', 'e1000000-0000-0000-0000-0000000000a1', 'e1000000-0000-0000-0000-0000000000d1'),
  ('e2000000-0000-0000-0000-000000000001', :'e2', 1001, 'yurtici', 'e2000000-0000-0000-0000-0000000000a1', 'e2000000-0000-0000-0000-0000000000d1');
insert into public.sefer_yukleri (firma_id, sefer_id, sira, musteri_id, yukleme_yeri, yukleme_tarihi, teslim_yeri, teslim_tarihi, navlun, gonderici) values
  (:'e1', 'e1000000-0000-0000-0000-000000000002', 1, 'e1000000-0000-0000-0000-0000000000c1', 'Bursa', '2026-12-20', 'Adana', '2026-12-21', 300, 'Üçüncü'),
  (:'e1', 'e1000000-0000-0000-0000-000000000001', 2, 'e1000000-0000-0000-0000-0000000000c1', 'Konya', '2026-12-18', 'Mersin', '2026-12-19', 200, 'İkinci'),
  (:'e1', 'e1000000-0000-0000-0000-000000000001', 1, 'e1000000-0000-0000-0000-0000000000c1', 'Ankara', '2026-12-18', 'Mersin', '2026-12-19', 100, 'Birinci'),
  (:'e2', 'e2000000-0000-0000-0000-000000000001', 1, 'e2000000-0000-0000-0000-0000000000c1', 'Samsun', '2026-12-18', 'Ordu', '2026-12-19', 900, 'Öteki');
