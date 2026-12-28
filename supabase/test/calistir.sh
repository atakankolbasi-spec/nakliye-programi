#!/usr/bin/env bash
# Kuralları taze bir yerel Postgres veritabanında dener. Bağlantı PG* ortam değişkenlerinden.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=nakliye_test
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
export PGDATABASE=$DB PGOPTIONS='--client-min-messages=warning'
psql -q -v ON_ERROR_STOP=1 -f supabase/test/00_supabase_taklit.sql
for f in supabase/migrations/*.sql; do
  # 0005 mevcut kayıtları numaralar; bunu denemek için ondan önce eski düzende kayıt eklenir.
  if [[ "$f" == *0005_belgeler.sql ]]; then psql -q -v ON_ERROR_STOP=1 -f supabase/test/0005_oncesi.sql; fi
  psql -q -v ON_ERROR_STOP=1 -f "$f"
done
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/testler.sql | grep -v '^$'

psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/cariler.sql | grep -v '^$'
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/filo.sql | grep -v '^$'
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/seferler.sql | grep -v '^$'
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/belgeler.sql | grep -v '^$'
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/plan.sql | grep -v '^$'

# Yarış testi: yöneticiliği az önce alınan kişinin, kilitte bekleyen işlemi tamamlanmamalı.
psql -q -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users (id, email) values
  ('d0000000-0000-0000-0000-000000000001', 'y1@yaris.test'), ('d0000000-0000-0000-0000-000000000002', 'y2@yaris.test'),
  ('d0000000-0000-0000-0000-000000000003', 'y3@yaris.test');
insert into public.firmalar (id, ad) values ('d0000000-0000-0000-0000-0000000000ff', 'Yarış Lojistik');
insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta) values
  ('d0000000-0000-0000-0000-0000000000ff', 'd0000000-0000-0000-0000-000000000001', 'yonetici', 'Yarış Bir', 'y1@yaris.test'),
  ('d0000000-0000-0000-0000-0000000000ff', 'd0000000-0000-0000-0000-000000000002', 'yonetici', 'Yarış İki', 'y2@yaris.test'),
  ('d0000000-0000-0000-0000-0000000000ff', 'd0000000-0000-0000-0000-000000000003', 'operasyon', 'Yarış Üç', 'y3@yaris.test');
SQL
psql -q -c "begin; select test.giris('d0000000-0000-0000-0000-000000000001'); select public.uye_rol_degistir('d0000000-0000-0000-0000-000000000002', 'goruntuleyici'); select pg_sleep(2); commit;" >/dev/null &
sleep 0.7
yaris=$(psql -qAt -c "select test.giris('d0000000-0000-0000-0000-000000000002')" -c "select public.uye_cikar('d0000000-0000-0000-0000-000000000003')" 2>&1 || true)
wait
if [[ "$yaris" == *yetki_yok* ]]; then echo "ok  yarış: yetkisi alınan yöneticinin bekleyen işlemi reddedilir"; else echo "BAŞARISIZ: yarış — beklenen yetki_yok, gelen: $yaris"; exit 1; fi
psql -qAt -c "select 'TOPLAM ' || gecen || ' kontrol geçti' from test.sayac"
