-- Supabase ortamının yerel taklidi. YALNIZCA TEST İÇİNDİR; gerçek projeye yapıştırılmaz.
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;

-- Supabase, public şemasındaki her yeni tablo ve işleve bu rollere geniş yetki verir;
-- asıl kilit RLS'tir. Testin gerçeğe benzemesi için aynısını yapıyoruz.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create schema test;
grant usage on schema test to public;
create table test.sayac (gecen int not null);
insert into test.sayac values (0);
grant all on test.sayac to public;

create function test.giris(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
create function test.anonim() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', false);
  perform set_config('role', 'anon', false);
end $$;
-- Veritabanı sahibi (Supabase panosundaki gibi).
create function test.sahip() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', false);
  perform set_config('role', 'none', false);
end $$;

create function test.esit(aciklama text, gercek text, beklenen text) returns text language plpgsql as $$
begin
  if gercek is distinct from beklenen then
    raise exception 'BAŞARISIZ: % — beklenen %, gelen %', aciklama, coalesce(beklenen, 'NULL'), coalesce(gercek, 'NULL');
  end if;
  update test.sayac set gecen = gecen + 1;
  return 'ok  ' || aciklama;
end $$;

-- Verilen SQL hata vermeli. `parca` verilirse hata mesajında geçmeli.
create function test.hata_bekle(aciklama text, sorgu text, parca text default null) returns text language plpgsql as $$
declare
  v_hata text;
begin
  begin
    execute sorgu;
  exception when others then
    v_hata := sqlerrm;
  end;
  if v_hata is null then
    raise exception 'BAŞARISIZ: % — hata bekleniyordu, işlem geçti', aciklama;
  end if;
  if parca is not null and position(parca in v_hata) = 0 then
    raise exception 'BAŞARISIZ: % — beklenen hata %, gelen %', aciklama, parca, v_hata;
  end if;
  update test.sayac set gecen = gecen + 1;
  return 'ok  ' || aciklama;
end $$;
