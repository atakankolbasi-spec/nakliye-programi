#!/usr/bin/env bash
# v2 kurallarını taze bir yerel Postgres veritabanında dener. Bağlantı PG* ortam değişkenlerinden.
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=nakliye_v2_test
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
export PGDATABASE=$DB PGOPTIONS='--client-min-messages=warning'
psql -q -v ON_ERROR_STOP=1 -f supabase/test/00_supabase_taklit.sql
# Bulutta zaten kurulu olan arka plan takip düzeni (0007 buna bağlanır).
for f in scripts/cloud/setup.sql scripts/cloud/live.sql; do psql -q -v ON_ERROR_STOP=1 -f "$f"; done
for f in supabase/v2/0*.sql; do psql -q -v ON_ERROR_STOP=1 -f "$f"; done
for f in supabase/v2/test/*.sql; do psql -qAt -v ON_ERROR_STOP=1 -f "$f" | grep -v '^$'; done
psql -qAt -c "select 'TOPLAM ' || gecen || ' kontrol geçti' from test.sayac"
