-- 0001 · Firmalar, üyeler ve davetler
-- Supabase SQL ekranına bir kez yapıştırılıp çalıştırılır.
-- Kural: bir firmanın verisini yalnızca o firmanın üyeleri görür. İstemci tablolara
-- doğrudan yazamaz; yazma işlemleri aşağıdaki işlevlerle yapılır.

create type public.uye_rolu as enum ('yonetici', 'operasyon', 'goruntuleyici');
create type public.firma_durumu as enum ('deneme', 'etkin', 'durduruldu');

-- Türkiye saatiyle bugünün tarihi (deneme süresi gün sınırı için).
create function public.bugun() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date
$$;

create table public.firmalar (
  id uuid primary key default gen_random_uuid(),
  ad text not null check (length(btrim(ad)) between 2 and 120),
  durum public.firma_durumu not null default 'deneme',
  deneme_bitis date not null default (public.bugun() + 14),
  olusturuldu timestamptz not null default now()
);

create table public.firma_uyeleri (
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  kullanici_id uuid not null references auth.users (id) on delete cascade,
  rol public.uye_rolu not null,
  ad_soyad text not null check (length(btrim(ad_soyad)) between 2 and 120),
  eposta text not null,
  katildi timestamptz not null default now(),
  primary key (firma_id, kullanici_id)
);
-- Bir kullanıcı tek firmaya üye olabilir.
create unique index firma_uyeleri_tek_firma on public.firma_uyeleri (kullanici_id);

create table public.davetler (
  kod text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  rol public.uye_rolu not null,
  olusturan uuid references auth.users (id) on delete set null,
  olusturuldu timestamptz not null default now(),
  son_gecerlilik timestamptz not null default (now() + interval '7 days'),
  kullanan uuid references auth.users (id) on delete set null,
  kullanildi timestamptz,
  iptal boolean not null default false
);
create index davetler_firma on public.davetler (firma_id);

-- ── Yardımcılar (sonraki tabloların kuralları da bunları kullanır) ─────────────
create function public.firmam() returns uuid
language sql stable security definer set search_path = '' as $$
  select firma_id from public.firma_uyeleri where kullanici_id = (select auth.uid())
$$;

create function public.rolum() returns public.uye_rolu
language sql stable security definer set search_path = '' as $$
  select rol from public.firma_uyeleri where kullanici_id = (select auth.uid())
$$;

-- Firma yazmaya açık mı: etkin, ya da denemesi bitmemiş (bitiş günü dahil).
create function public.firma_yazilabilir() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select f.durum = 'etkin' or (f.durum = 'deneme' and f.deneme_bitis >= public.bugun())
       from public.firmalar f where f.id = public.firmam()),
    false)
$$;

-- Bu kullanıcı kayıt ekleyip değiştirebilir mi: yönetici/operasyon ve firma yazmaya açık.
create function public.yazabilirim() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.rolum() in ('yonetici', 'operasyon'), false) and public.firma_yazilabilir()
$$;

-- ── Satır düzeyi güvenlik ─────────────────────────────────────────────────────
alter table public.firmalar enable row level security;
alter table public.firma_uyeleri enable row level security;
alter table public.davetler enable row level security;

revoke all on public.firmalar, public.firma_uyeleri, public.davetler from public, anon, authenticated;
grant select on public.firmalar, public.firma_uyeleri, public.davetler to authenticated;
grant update (ad) on public.firmalar to authenticated;

create policy firma_oku on public.firmalar for select to authenticated
  using (id = (select public.firmam()));
create policy firma_ad_guncelle on public.firmalar for update to authenticated
  using (id = (select public.firmam()) and (select public.rolum()) = 'yonetici')
  with check (id = (select public.firmam()));
create policy uye_oku on public.firma_uyeleri for select to authenticated
  using (firma_id = (select public.firmam()));
create policy davet_oku on public.davetler for select to authenticated
  using (firma_id = (select public.firmam()) and (select public.rolum()) = 'yonetici');

-- Not: deneme süresi bitmiş ya da durdurulmuş firmada kilitlenen şey iş kayıtlarıdır
-- (yazabilirim()). Kullanıcı yönetimi ve firma adı bilerek açık kalır.
-- Not: bir firmanın tek yöneticisi olan kullanıcıyı Supabase panosundan silmeyin;
-- firma yöneticisiz kalır.
-- ── İşlemler ──────────────────────────────────────────────────────────────────
create function public.ad_gecerli(p text) returns boolean
language sql immutable set search_path = '' as $$
  select length(btrim(coalesce(p, ''))) between 2 and 120
$$;

-- Yeni firma kurar; çağıran kişi yöneticisi olur. 14 günlük deneme başlar.
create function public.firma_olustur(p_firma_adi text, p_ad_soyad text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_kullanici uuid := auth.uid();
  v_eposta text;
  v_firma uuid;
begin
  if v_kullanici is null then raise exception 'giris_gerekli'; end if;
  if not public.ad_gecerli(p_firma_adi) or not public.ad_gecerli(p_ad_soyad) then raise exception 'gecersiz_ad'; end if;
  if exists (select 1 from public.firma_uyeleri where kullanici_id = v_kullanici) then raise exception 'zaten_uye'; end if;
  select email into v_eposta from auth.users where id = v_kullanici;
  insert into public.firmalar (ad) values (btrim(p_firma_adi)) returning id into v_firma;
  insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta)
    values (v_firma, v_kullanici, 'yonetici', btrim(p_ad_soyad), coalesce(v_eposta, ''));
  return v_firma;
exception when unique_violation then
  raise exception 'zaten_uye';
end $$;

-- Yönetici, verdiği rolde tek kullanımlık, 7 gün geçerli bir davet kodu üretir.
create function public.davet_olustur(p_rol public.uye_rolu)
returns table (kod text, rol public.uye_rolu, son_gecerlilik timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or public.rolum() is distinct from 'yonetici' then raise exception 'yetki_yok'; end if;
  return query
    insert into public.davetler as d (firma_id, rol, olusturan) values (v_firma, p_rol, auth.uid())
    returning d.kod, d.rol, d.son_gecerlilik;
end $$;

create function public.davet_iptal(p_kod text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or public.rolum() is distinct from 'yonetici' then raise exception 'yetki_yok'; end if;
  update public.davetler d set iptal = true
    where d.kod = p_kod and d.firma_id = v_firma and d.kullanildi is null;
  if not found then raise exception 'davet_gecersiz'; end if;
end $$;

-- Davet sayfası için: geçerli bir davetin firma adı ve rolü. Giriş gerektirmez;
-- kod uzun ve rastgele olduğu için yalnızca linki bilen görür.
create function public.davet_bilgisi(p_kod text)
returns table (firma_adi text, rol public.uye_rolu)
language sql stable security definer set search_path = '' as $$
  select f.ad, d.rol
    from public.davetler d join public.firmalar f on f.id = d.firma_id
   where d.kod = p_kod and not d.iptal and d.kullanildi is null and d.son_gecerlilik > now()
$$;

-- Giriş yapmış, firması olmayan kullanıcı daveti kabul eder ve o firmaya katılır.
create function public.davet_kabul(p_kod text, p_ad_soyad text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_kullanici uuid := auth.uid();
  v_davet public.davetler;
  v_eposta text;
begin
  if v_kullanici is null then raise exception 'giris_gerekli'; end if;
  if not public.ad_gecerli(p_ad_soyad) then raise exception 'gecersiz_ad'; end if;
  if exists (select 1 from public.firma_uyeleri where kullanici_id = v_kullanici) then raise exception 'zaten_uye'; end if;
  select * into v_davet from public.davetler d where d.kod = p_kod for update;
  if not found or v_davet.iptal or v_davet.kullanildi is not null or v_davet.son_gecerlilik <= now() then
    raise exception 'davet_gecersiz';
  end if;
  select email into v_eposta from auth.users where id = v_kullanici;
  insert into public.firma_uyeleri (firma_id, kullanici_id, rol, ad_soyad, eposta)
    values (v_davet.firma_id, v_kullanici, v_davet.rol, btrim(p_ad_soyad), coalesce(v_eposta, ''));
  update public.davetler d set kullanan = v_kullanici, kullanildi = now() where d.kod = p_kod;
  return v_davet.firma_id;
exception when unique_violation then
  raise exception 'zaten_uye';
end $$;

-- Yönetici, kendi firmasındaki bir üyenin rolünü değiştirir. Firma yöneticisiz kalamaz.
create function public.uye_rol_degistir(p_kullanici uuid, p_rol public.uye_rolu) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null then raise exception 'yetki_yok'; end if;
  -- Önce firmanın üye satırlarını kilitle, yetkiyi kilitten SONRA oku: aynı anda rolü
  -- düşürülen ya da çıkarılan bir yöneticinin bekleyen işlemi geçmesin.
  perform 1 from public.firma_uyeleri u where u.firma_id = v_firma for update;
  if not exists (select 1 from public.firma_uyeleri u
                  where u.firma_id = v_firma and u.kullanici_id = auth.uid() and u.rol = 'yonetici') then
    raise exception 'yetki_yok';
  end if;
  if not exists (select 1 from public.firma_uyeleri u where u.firma_id = v_firma and u.kullanici_id = p_kullanici) then
    raise exception 'yetki_yok';
  end if;
  if p_rol <> 'yonetici' and not exists (
    select 1 from public.firma_uyeleri u
     where u.firma_id = v_firma and u.rol = 'yonetici' and u.kullanici_id <> p_kullanici) then
    raise exception 'son_yonetici';
  end if;
  update public.firma_uyeleri u set rol = p_rol where u.firma_id = v_firma and u.kullanici_id = p_kullanici;
end $$;

-- Yönetici, kendi firmasından bir üyeyi çıkarır. Son yönetici çıkarılamaz.
create function public.uye_cikar(p_kullanici uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null then raise exception 'yetki_yok'; end if;
  -- Önce firmanın üye satırlarını kilitle, yetkiyi kilitten SONRA oku: aynı anda rolü
  -- düşürülen ya da çıkarılan bir yöneticinin bekleyen işlemi geçmesin.
  perform 1 from public.firma_uyeleri u where u.firma_id = v_firma for update;
  if not exists (select 1 from public.firma_uyeleri u
                  where u.firma_id = v_firma and u.kullanici_id = auth.uid() and u.rol = 'yonetici') then
    raise exception 'yetki_yok';
  end if;
  if not exists (select 1 from public.firma_uyeleri u where u.firma_id = v_firma and u.kullanici_id = p_kullanici) then
    raise exception 'yetki_yok';
  end if;
  if not exists (
    select 1 from public.firma_uyeleri u
     where u.firma_id = v_firma and u.rol = 'yonetici' and u.kullanici_id <> p_kullanici) then
    raise exception 'son_yonetici';
  end if;
  delete from public.firma_uyeleri u where u.firma_id = v_firma and u.kullanici_id = p_kullanici;
end $$;

-- ── İşlev yetkileri: varsayılan geniş yetkiyi kaldır, yalnızca gerekeni ver ───
revoke execute on function
  public.bugun(), public.ad_gecerli(text),
  public.firmam(), public.rolum(), public.firma_yazilabilir(), public.yazabilirim(),
  public.firma_olustur(text, text), public.davet_olustur(public.uye_rolu), public.davet_iptal(text),
  public.davet_bilgisi(text), public.davet_kabul(text, text),
  public.uye_rol_degistir(uuid, public.uye_rolu), public.uye_cikar(uuid)
from public, anon, authenticated;

grant execute on function
  public.bugun(), public.ad_gecerli(text),
  public.firmam(), public.rolum(), public.firma_yazilabilir(), public.yazabilirim(),
  public.firma_olustur(text, text), public.davet_olustur(public.uye_rolu), public.davet_iptal(text),
  public.davet_bilgisi(text), public.davet_kabul(text, text),
  public.uye_rol_degistir(uuid, public.uye_rolu), public.uye_cikar(uuid)
to authenticated;

grant execute on function public.davet_bilgisi(text) to anon;
