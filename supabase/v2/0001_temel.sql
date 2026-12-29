-- v2 · 0001 · Çok firmalı temel: platform yöneticisi, firmalar, şubeler, üyeler ve yetkiler
-- Kurallar:
--  · Firmayı ve ana yöneticisini yalnızca platform yöneticisi açar; dışarıdan kayıt yoktur.
--  · Ana yönetici kendi personelini ve sürücülerini açar, ekran ve şube yetkisini belirler.
--  · Bir firmanın verisini yalnızca o firmanın etkin üyeleri görür.
--  · Giriş hesabını (şifreyi) sunucu işlevi açar; buradaki işlevler hesabı firmaya bağlar.

create type public.paket as enum ('baslangic', 'standart', 'filo', 'kurumsal');
create type public.firma_durumu as enum ('deneme', 'etkin', 'durduruldu');
create type public.uye_rolu as enum ('yonetici', 'personel', 'surucu');

create function public.bugun() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date
$$;

-- Yetki verilebilen ekranlar.
create function public.ekran_listesi() returns text[]
language sql immutable set search_path = '' as $$
  select array['siparisler', 'seferler', 'yukleme', 'gumruk', 'filo', 'suruculer', 'tasiyicilar',
               'musteriler', 'teklifler', 'finans', 'raporlar', 'subeler']
$$;

-- Giriş e-postası: kullanıcı firma kodu + kullanıcı adıyla girer, sistem bu adrese çevirir.
create function public.giris_eposta(p_kod text, p_kullanici_adi text) returns text
language sql immutable set search_path = '' as $$
  select lower(p_kod) || '.' || lower(p_kullanici_adi) || '@example.com'
$$;

create table public.platform_yoneticileri (
  kullanici_id uuid primary key references auth.users (id) on delete cascade
);

create table public.firmalar (
  id uuid primary key default gen_random_uuid(),
  kod text not null unique check (kod ~ '^[a-z0-9]{3,20}$'),
  ad text not null check (length(btrim(ad)) between 2 and 120),
  paket public.paket not null default 'baslangic',
  arac_siniri integer not null default 5 check (arac_siniri between 1 and 100000),
  durum public.firma_durumu not null default 'deneme',
  deneme_bitis date not null default (public.bugun() + 14),
  olusturuldu timestamptz not null default now()
);

create table public.subeler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  ad text not null check (length(btrim(ad)) between 2 and 80),
  arsiv boolean not null default false,
  olusturuldu timestamptz not null default now(),
  unique (firma_id, id)
);
create unique index subeler_ad on public.subeler (firma_id, lower(btrim(ad)));

create table public.uyeler (
  kullanici_id uuid primary key references auth.users (id) on delete cascade,
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  kullanici_adi text not null check (kullanici_adi ~ '^[a-z0-9_]{3,30}$'),
  ad_soyad text not null check (length(btrim(ad_soyad)) between 2 and 120),
  rol public.uye_rolu not null,
  -- Personelin görebildiği ekranlar; yönetici hepsini görür, sürücü hiçbirini.
  ekranlar text[] not null default '{}' check (ekranlar <@ public.ekran_listesi()),
  -- Personel kayıt girebilir mi (yalnızca yetkili olduğu ekranlarda).
  yazar boolean not null default false,
  -- Boş (null) ise bütün şubeler.
  subeler uuid[],
  -- Sürücü rolündeki üyenin sürücü kartı (0002'de bağlanır).
  surucu_id uuid,
  etkin boolean not null default true,
  olusturuldu timestamptz not null default now()
);
create unique index uyeler_ad on public.uyeler (firma_id, kullanici_adi);

-- ── Yardımcılar ──────────────────────────────────────────────────────────────
create function public.platformdayim() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_yoneticileri where kullanici_id = (select auth.uid()))
$$;

-- Etkin üyenin firması; üye değilse ya da kapatıldıysa null.
create function public.firmam() returns uuid
language sql stable security definer set search_path = '' as $$
  select firma_id from public.uyeler where kullanici_id = (select auth.uid()) and etkin
$$;

create function public.rolum() returns public.uye_rolu
language sql stable security definer set search_path = '' as $$
  select rol from public.uyeler where kullanici_id = (select auth.uid()) and etkin
$$;

create function public.yoneticiyim() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.rolum() = 'yonetici', false)
$$;

-- Firma kayıt girmeye açık mı: etkin, ya da denemesi bitmemiş (bitiş günü dahil).
create function public.firma_acik() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select f.durum = 'etkin' or (f.durum = 'deneme' and f.deneme_bitis >= public.bugun())
       from public.firmalar f where f.id = public.firmam()),
    false)
$$;

-- Verilen ekranlardan en az birini görebilir mi.
create function public.gorebilirim(variadic p_ekranlar text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.rol = 'yonetici' or (u.rol = 'personel' and u.ekranlar && p_ekranlar)
       from public.uyeler u where u.kullanici_id = (select auth.uid()) and u.etkin),
    false)
$$;

-- Verilen ekranda kayıt girebilir mi.
create function public.yazabilirim(p_ekran text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.rol = 'yonetici' or (u.rol = 'personel' and u.yazar and p_ekran = any (u.ekranlar))
       from public.uyeler u where u.kullanici_id = (select auth.uid()) and u.etkin),
    false) and public.firma_acik()
$$;

-- Verilen şubenin kaydını görebilir mi (şubesiz kayıt herkese açıktır).
create function public.subem(p_sube uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p_sube is null or u.subeler is null or p_sube = any (u.subeler)
       from public.uyeler u where u.kullanici_id = (select auth.uid()) and u.etkin),
    false)
$$;

-- ── Satır düzeyi güvenlik ────────────────────────────────────────────────────
alter table public.platform_yoneticileri enable row level security;
alter table public.firmalar enable row level security;
alter table public.subeler enable row level security;
alter table public.uyeler enable row level security;

revoke all on public.platform_yoneticileri, public.firmalar, public.subeler, public.uyeler from public, anon, authenticated;
grant select on public.firmalar, public.subeler, public.uyeler to authenticated;
grant insert (ad), update (ad, arsiv) on public.subeler to authenticated;

create policy firma_oku on public.firmalar for select to authenticated
  using (id = (select public.firmam()) or (select public.platformdayim()));
create policy sube_oku on public.subeler for select to authenticated
  using (firma_id = (select public.firmam()));
create policy sube_ekle on public.subeler for insert to authenticated
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim('subeler')));
create policy sube_guncelle on public.subeler for update to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim('subeler')))
  with check (firma_id = (select public.firmam()));
-- Yönetici bütün üyeleri, diğerleri yalnızca kendini görür.
create policy uye_oku on public.uyeler for select to authenticated
  using ((firma_id = (select public.firmam()) and ((select public.yoneticiyim()) or kullanici_id = (select auth.uid())))
         or (select public.platformdayim()));

-- Şube eklenirken firma istemciden alınmaz: istemcinin firma sütununa yazma yetkisi yoktur,
-- boş gelen firma üyenin firmasıyla doldurulur. (Firma açılırken MERKEZ şubesini işlev yazar.)
create function public.sube_firma() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.firma_id := coalesce(new.firma_id, public.firmam());
  if new.firma_id is null then raise exception 'yetki_yok'; end if;
  return new;
end $$;
create trigger sube_firma before insert on public.subeler for each row execute function public.sube_firma();

-- ── Platform işlemleri ───────────────────────────────────────────────────────
-- Yeni firma açar: firma, MERKEZ şubesi ve ana yönetici. p_yonetici, sunucu işlevinin
-- az önce açtığı giriş hesabıdır; e-postası firma kodu ve kullanıcı adıyla eşleşmelidir.
create function public.platform_firma_ac(
  p_kod text, p_ad text, p_paket public.paket, p_arac_siniri integer, p_deneme_gun integer,
  p_yonetici uuid, p_kullanici_adi text, p_ad_soyad text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if not public.platformdayim() then raise exception 'yetki_yok'; end if;
  if p_deneme_gun is null or p_deneme_gun not between 0 and 365 then raise exception 'gecersiz_kayit'; end if;
  if not exists (select 1 from auth.users k where k.id = p_yonetici
                   and lower(k.email) = public.giris_eposta(p_kod, p_kullanici_adi))
     or exists (select 1 from public.platform_yoneticileri where kullanici_id = p_yonetici) then
    raise exception 'gecersiz_kayit';
  end if;
  insert into public.firmalar (kod, ad, paket, arac_siniri, deneme_bitis)
    values (p_kod, btrim(p_ad), p_paket, p_arac_siniri, public.bugun() + p_deneme_gun) returning id into v_firma;
  insert into public.subeler (firma_id, ad) values (v_firma, 'MERKEZ');
  insert into public.uyeler (kullanici_id, firma_id, kullanici_adi, ad_soyad, rol)
    values (p_yonetici, v_firma, p_kullanici_adi, btrim(p_ad_soyad), 'yonetici');
  return v_firma;
exception
  when unique_violation then raise exception 'zaten_var';
  when check_violation or not_null_violation then raise exception 'gecersiz_kayit';
end $$;

-- Paketi, araç sınırını, durumu ya da deneme bitişini değiştirir; boş bırakılan aynı kalır.
create function public.platform_firma_guncelle(
  p_firma uuid, p_durum public.firma_durumu default null, p_paket public.paket default null,
  p_arac_siniri integer default null, p_deneme_bitis date default null, p_ad text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if not public.platformdayim() then raise exception 'yetki_yok'; end if;
  update public.firmalar f set
      durum = coalesce(p_durum, f.durum), paket = coalesce(p_paket, f.paket),
      arac_siniri = coalesce(p_arac_siniri, f.arac_siniri),
      deneme_bitis = coalesce(p_deneme_bitis, f.deneme_bitis), ad = coalesce(btrim(p_ad), f.ad)
    where f.id = p_firma;
  if not found then raise exception 'gecersiz_kayit'; end if;
exception when check_violation then raise exception 'gecersiz_kayit';
end $$;

-- ── Üye işlemleri (ana yönetici) ─────────────────────────────────────────────
create function public.uye_alanlari_gecerli(p_rol public.uye_rolu, p_ekranlar text[], p_subeler uuid[], p_firma uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_ekranlar <@ public.ekran_listesi(), false)
     and (p_subeler is null or (cardinality(p_subeler) between 1 and 200 and not exists (
            select 1 from unnest(p_subeler) s(id)
             where not exists (select 1 from public.subeler b where b.id = s.id and b.firma_id = p_firma))))
$$;

-- Sunucu işlevinin az önce açtığı giriş hesabını firmaya bağlar.
create function public.uye_ekle(
  p_kullanici uuid, p_kullanici_adi text, p_ad_soyad text, p_rol public.uye_rolu,
  p_ekranlar text[] default '{}', p_yazar boolean default false, p_subeler uuid[] default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_kod text;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yoneticiyim() then raise exception 'yetki_yok'; end if;
  select kod into v_kod from public.firmalar where id = v_firma;
  if not exists (select 1 from auth.users k where k.id = p_kullanici
                   and lower(k.email) = public.giris_eposta(v_kod, p_kullanici_adi))
     or exists (select 1 from public.platform_yoneticileri where kullanici_id = p_kullanici)
     or not public.uye_alanlari_gecerli(p_rol, p_ekranlar, p_subeler, v_firma) then
    raise exception 'gecersiz_kayit';
  end if;
  insert into public.uyeler (kullanici_id, firma_id, kullanici_adi, ad_soyad, rol, ekranlar, yazar, subeler)
    values (p_kullanici, v_firma, p_kullanici_adi, btrim(p_ad_soyad), p_rol,
            case when p_rol = 'personel' then p_ekranlar else '{}' end,
            p_rol = 'personel' and coalesce(p_yazar, false),
            case when p_rol = 'yonetici' then null else p_subeler end);
exception
  when unique_violation then raise exception 'zaten_var';
  when check_violation or not_null_violation then raise exception 'gecersiz_kayit';
end $$;

-- Üyenin adını, rolünü, yetkilerini ya da açık/kapalı durumunu değiştirir.
-- Firma etkin yöneticisiz bırakılamaz.
create function public.uye_guncelle(
  p_kullanici uuid, p_ad_soyad text, p_rol public.uye_rolu, p_ekranlar text[],
  p_yazar boolean, p_subeler uuid[], p_etkin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null then raise exception 'yetki_yok'; end if;
  -- Önce firmanın üye satırları kilitlenir, yetki kilitten sonra okunur.
  perform 1 from public.uyeler u where u.firma_id = v_firma for update;
  if not exists (select 1 from public.uyeler u where u.firma_id = v_firma
                   and u.kullanici_id = (select auth.uid()) and u.rol = 'yonetici' and u.etkin)
     or not exists (select 1 from public.uyeler u where u.firma_id = v_firma and u.kullanici_id = p_kullanici) then
    raise exception 'yetki_yok';
  end if;
  if p_rol is null or p_etkin is null or not public.uye_alanlari_gecerli(p_rol, p_ekranlar, p_subeler, v_firma) then
    raise exception 'gecersiz_kayit';
  end if;
  if (p_rol <> 'yonetici' or not p_etkin) and not exists (
       select 1 from public.uyeler u where u.firma_id = v_firma and u.rol = 'yonetici' and u.etkin
          and u.kullanici_id <> p_kullanici) then
    raise exception 'son_yonetici';
  end if;
  update public.uyeler u set
      ad_soyad = btrim(p_ad_soyad), rol = p_rol, etkin = p_etkin,
      ekranlar = case when p_rol = 'personel' then p_ekranlar else '{}' end,
      yazar = p_rol = 'personel' and coalesce(p_yazar, false),
      subeler = case when p_rol = 'yonetici' then null else p_subeler end,
      surucu_id = case when p_rol = 'surucu' then u.surucu_id else null end
    where u.kullanici_id = p_kullanici;
exception when check_violation or not_null_violation then raise exception 'gecersiz_kayit';
end $$;

revoke all on function public.platform_firma_ac(text, text, public.paket, integer, integer, uuid, text, text) from public, anon;
revoke all on function public.platform_firma_guncelle(uuid, public.firma_durumu, public.paket, integer, date, text) from public, anon;
revoke all on function public.uye_ekle(uuid, text, text, public.uye_rolu, text[], boolean, uuid[]) from public, anon;
revoke all on function public.uye_guncelle(uuid, text, public.uye_rolu, text[], boolean, uuid[], boolean) from public, anon;
revoke all on function public.uye_alanlari_gecerli(public.uye_rolu, text[], uuid[], uuid) from public, anon, authenticated;
revoke all on function public.sube_firma() from public, anon, authenticated;
