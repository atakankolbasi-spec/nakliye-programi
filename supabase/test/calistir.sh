#!/usr/bin/env bash
# Kuralları taze bir yerel Postgres veritabanında dener. Bağlantı PG* ortam değişkenlerinden.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=nakliye_test
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
export PGDATABASE=$DB PGOPTIONS='--client-min-messages=warning'
psql -q -v ON_ERROR_STOP=1 -f supabase/test/00_supabase_taklit.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -f "$f"; done
psql -qAt -v ON_ERROR_STOP=1 -f supabase/test/testler.sql | grep -v '^$'
