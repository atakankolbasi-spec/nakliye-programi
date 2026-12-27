-- Filo (çekici ve dorse) ile sürücüler. Her firma yalnızca kendi kayıtlarını görür.
-- Yönetici ve operasyon ekler/değiştirir; görüntüleyici yalnızca okur.
-- Deneme süresi bitmiş ya da durdurulmuş firma okur ama yazamaz.
-- Kayıtlar kalıcı silinmez: silindi_at dolu ise "silinmiş" sayılır ve geri alınabilir.
-- "Seferde" durumu burada tutulmaz; açık seferlerden hesaplanır.
-- Bu dosya bir kez çalıştırılır.

create type public.arac_turu as enum ('cekici', 'dorse');
create type public.arac_durumu as enum ('musait', 'bakimda');

create table public.araclar (
  id uuid primary key default gen_random_uuid(),
  -- İstemci bu alanı yazamaz; kayıt, ekleyen kişinin firmasına bağlanır.
  firma_id uuid not null default public.firmam() references public.firmalar (id) on delete cascade,
  tur public.arac_turu not null,
  plaka text not null check (plaka = btrim(plaka) and length(plaka) between 2 and 20),
  -- Karşılaştırma için: boşluksuz, büyük harf. Aynı firmada aynı plaka iki kez olamaz.
  plaka_duz text generated always as (upper(regexp_replace(plaka, '[^A-Za-z0-9]', '', 'g'))) stored
    check (length(plaka_duz) >= 2),
  marka text not null default '' check (length(marka) <= 40),
  model text not null default '' check (length(model) <= 40),
  model_yili integer check (model_yili between 1950 and 2100),
  dorse_tipi text not null default '' check (length(dorse_tipi) <= 40),
  durum public.arac_durumu not null default 'musait',
  notlar text not null default '' check (length(notlar) <= 1000),
  silindi_at timestamptz,
  olusturuldu timestamptz not null default now(),
  guncellendi timestamptz not null default now()
);
create index araclar_firma on public.araclar (firma_id);
create unique index araclar_plaka_tek on public.araclar (firma_id, plaka_duz) where silindi_at is null;
create trigger araclar_guncellendi before update on public.araclar
  for each row execute function public.guncellendi_yaz();

create table public.suruculer (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null default public.firmam() references public.firmalar (id) on delete cascade,
  ad text not null check (ad = btrim(ad) and length(ad) between 2 and 120),
  telefon text not null default '' check (length(telefon) <= 40),
  -- Kimlik bilgileri: yalnızca yönetici ve operasyon okur (aşağıdaki surucu_kimlikleri işlevi).
  tc_no text not null default '' check (tc_no = '' or tc_no ~ '^[0-9]{11}$'),
  ehliyet_no text not null default '' check (length(ehliyet_no) <= 30),
  notlar text not null default '' check (length(notlar) <= 1000),
  silindi_at timestamptz,
  olusturuldu timestamptz not null default now(),
  guncellendi timestamptz not null default now()
);
create index suruculer_firma on public.suruculer (firma_id);
create trigger suruculer_guncellendi before update on public.suruculer
  for each row execute function public.guncellendi_yaz();

-- ── Satır düzeyi güvenlik ─────────────────────────────────────────────────────
alter table public.araclar enable row level security;
alter table public.suruculer enable row level security;

revoke all on public.araclar, public.suruculer from public, anon, authenticated;
grant select on public.araclar to authenticated;
-- firma_id, id ve tarih alanları listede yok: istemci bunları yazamaz.
grant insert (tur, plaka, marka, model, model_yili, dorse_tipi, durum, notlar) on public.araclar to authenticated;
grant update (tur, plaka, marka, model, model_yili, dorse_tipi, durum, notlar, silindi_at) on public.araclar to authenticated;
-- tc_no ve ehliyet_no okuma listesinde yok: doğrudan okunamaz.
grant select (id, firma_id, ad, telefon, notlar, silindi_at, olusturuldu, guncellendi) on public.suruculer to authenticated;
grant insert (ad, telefon, tc_no, ehliyet_no, notlar) on public.suruculer to authenticated;
grant update (ad, telefon, tc_no, ehliyet_no, notlar, silindi_at) on public.suruculer to authenticated;
-- Silme (delete) yetkisi bilerek verilmedi.

create policy arac_oku on public.araclar for select to authenticated
  using (firma_id = (select public.firmam()));
create policy arac_ekle on public.araclar for insert to authenticated
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));
create policy arac_guncelle on public.araclar for update to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim()))
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));

create policy surucu_oku on public.suruculer for select to authenticated
  using (firma_id = (select public.firmam()));
create policy surucu_ekle on public.suruculer for insert to authenticated
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));
create policy surucu_guncelle on public.suruculer for update to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim()))
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));

-- Sürücülerin kimlik bilgileri: yalnızca kendi firmasının yöneticisi ve operasyonu görür.
-- Görüntüleyici, firmasız ya da girişsiz kişi boş liste alır.
create function public.surucu_kimlikleri()
returns table (id uuid, tc_no text, ehliyet_no text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.tc_no, s.ehliyet_no
  from public.suruculer s
  where s.firma_id = public.firmam() and public.rolum() in ('yonetici', 'operasyon')
$$;
revoke all on function public.surucu_kimlikleri() from public, anon;
grant execute on function public.surucu_kimlikleri() to authenticated;
