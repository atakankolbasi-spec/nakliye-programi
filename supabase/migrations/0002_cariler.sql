-- Cariler: müşteri ve tedarikçi kartları. Her firma yalnızca kendi carilerini görür.
-- Yönetici ve operasyon ekler/değiştirir; görüntüleyici yalnızca okur.
-- Deneme süresi bitmiş ya da durdurulmuş firma okur ama yazamaz.
-- Cari kalıcı silinmez: silindi_at dolu ise "silinmiş" sayılır ve geri alınabilir.
-- Bu dosya bir kez çalıştırılır.

create type public.cari_turu as enum ('musteri', 'tedarikci', 'ikisi');

create table public.cariler (
  id uuid primary key default gen_random_uuid(),
  -- İstemci bu alanı yazamaz; kayıt, ekleyen kişinin firmasına bağlanır.
  firma_id uuid not null default public.firmam() references public.firmalar (id) on delete cascade,
  tur public.cari_turu not null,
  unvan text not null check (unvan = btrim(unvan) and length(unvan) between 2 and 200),
  kisa_ad text not null default '' check (length(kisa_ad) <= 60),
  vergi_dairesi text not null default '' check (length(vergi_dairesi) <= 60),
  vergi_no text not null default '' check (length(vergi_no) <= 30),
  yetkili text not null default '' check (length(yetkili) <= 120),
  telefon text not null default '' check (length(telefon) <= 40),
  eposta text not null default '' check (length(eposta) <= 120),
  sehir text not null default '' check (length(sehir) <= 60),
  vade_gun integer not null default 0 check (vade_gun between 0 and 365),
  notlar text not null default '' check (length(notlar) <= 1000),
  -- Kayıtlı adresler: [{ "baslik": "...", "sehir": "...", "adres": "..." }]
  adresler jsonb not null default '[]'::jsonb
    check (jsonb_typeof(adresler) = 'array' and jsonb_array_length(adresler) <= 20 and length(adresler::text) <= 8000),
  silindi_at timestamptz,
  olusturuldu timestamptz not null default now(),
  guncellendi timestamptz not null default now()
);
create index cariler_firma on public.cariler (firma_id);

create function public.guncellendi_yaz() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.guncellendi := now();
  return new;
end $$;
revoke all on function public.guncellendi_yaz() from public, anon, authenticated;
create trigger cariler_guncellendi before update on public.cariler
  for each row execute function public.guncellendi_yaz();

-- ── Satır düzeyi güvenlik ─────────────────────────────────────────────────────
alter table public.cariler enable row level security;

revoke all on public.cariler from public, anon, authenticated;
grant select on public.cariler to authenticated;
-- firma_id, id ve tarih alanları listede yok: istemci bunları yazamaz.
grant insert (tur, unvan, kisa_ad, vergi_dairesi, vergi_no, yetkili, telefon, eposta, sehir, vade_gun, notlar, adresler)
  on public.cariler to authenticated;
grant update (tur, unvan, kisa_ad, vergi_dairesi, vergi_no, yetkili, telefon, eposta, sehir, vade_gun, notlar, adresler, silindi_at)
  on public.cariler to authenticated;
-- Silme (delete) yetkisi bilerek verilmedi.

create policy cari_oku on public.cariler for select to authenticated
  using (firma_id = (select public.firmam()));
create policy cari_ekle on public.cariler for insert to authenticated
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));
create policy cari_guncelle on public.cariler for update to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim()))
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));
