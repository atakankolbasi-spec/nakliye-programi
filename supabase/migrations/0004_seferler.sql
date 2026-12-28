-- Seferler ve seferin içindeki yükler (bir seferde birden çok müşterinin yükü olabilir).
-- Her firma yalnızca kendi seferlerini görür.
-- Yönetici ve operasyon ekler/değiştirir; görüntüleyici yalnızca okur.
-- Deneme süresi bitmiş ya da durdurulmuş firma okur ama yazamaz.
-- Sefer kalıcı silinmez: silindi_at dolu ise "silinmiş" sayılır ve geri alınabilir.
-- Sefer ve yükleri tek seferde, sefer_kaydet işleviyle yazılır (yarım kayıt kalmaz).
-- Sefer numarası (SF-1001, SF-1002…) firmaya özeldir, kayıt sırasında verilir ve değişmez.
-- Bu dosya bir kez çalıştırılır.

create type public.sefer_turu as enum ('yurtici', 'yurtdisi', 'transit');
create type public.sefer_durumu as enum ('planlandi', 'yuklendi', 'yolda', 'teslim_edildi', 'fatura_bekliyor', 'kapandi', 'iptal');
create type public.para_birimi as enum ('TRY', 'EUR', 'USD');
create type public.arac_kaynagi as enum ('ozmal', 'tedarikci');

-- Firmanın son verdiği sefer numarası. İstemci bu tabloya hiç erişemez.
create table public.sefer_sayaclari (
  firma_id uuid primary key references public.firmalar (id) on delete cascade,
  son integer not null
);

create table public.seferler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sira integer not null,
  no text generated always as ('SF-' || sira) stored,
  tur public.sefer_turu not null,
  durum public.sefer_durumu not null default 'planlandi',
  para_birimi public.para_birimi not null default 'TRY',
  -- 1 birim para kaç TL. TL seferde 1.
  kur numeric(12, 4) not null default 1 check (kur > 0 and kur <= 100000),
  km integer check (km between 0 and 100000),
  arac_kaynak public.arac_kaynagi not null default 'ozmal',
  cekici_id uuid references public.araclar (id),
  dorse_id uuid references public.araclar (id),
  surucu_id uuid references public.suruculer (id),
  tedarikci_id uuid references public.cariler (id),
  ted_plaka text not null default '' check (length(ted_plaka) <= 20),
  ted_surucu text not null default '' check (length(ted_surucu) <= 120),
  alis_navlunu numeric(14, 2) not null default 0 check (alis_navlunu between 0 and 1000000000),
  masraf_yakit numeric(14, 2) not null default 0 check (masraf_yakit between 0 and 1000000000),
  masraf_yol numeric(14, 2) not null default 0 check (masraf_yol between 0 and 1000000000),
  masraf_surucu numeric(14, 2) not null default 0 check (masraf_surucu between 0 and 1000000000),
  masraf_diger numeric(14, 2) not null default 0 check (masraf_diger between 0 and 1000000000),
  notlar text not null default '' check (length(notlar) <= 1000),
  silindi_at timestamptz,
  olusturuldu timestamptz not null default now(),
  guncellendi timestamptz not null default now(),
  unique (firma_id, sira),
  check (para_birimi <> 'TRY' or kur = 1),
  -- Öz mal araçta çekici ve sürücü; tedarikçi aracında tedarikçi ve plaka zorunlu. İkisi karışmaz.
  check (
    (arac_kaynak = 'ozmal' and cekici_id is not null and surucu_id is not null
      and tedarikci_id is null and ted_plaka = '' and ted_surucu = '' and alis_navlunu = 0)
    or
    (arac_kaynak = 'tedarikci' and tedarikci_id is not null and length(ted_plaka) >= 2
      and cekici_id is null and dorse_id is null and surucu_id is null)
  )
);
create index seferler_firma on public.seferler (firma_id);
create trigger seferler_guncellendi before update on public.seferler
  for each row execute function public.guncellendi_yaz();

create table public.sefer_yukleri (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sefer_id uuid not null references public.seferler (id) on delete cascade,
  -- Yükün sefer içindeki sırası (1, 2, 3…).
  sira smallint not null check (sira between 1 and 40),
  musteri_id uuid not null references public.cariler (id),
  yukleme_yeri text not null check (yukleme_yeri = btrim(yukleme_yeri) and length(yukleme_yeri) between 2 and 80),
  yukleme_tarihi date not null,
  teslim_yeri text not null check (teslim_yeri = btrim(teslim_yeri) and length(teslim_yeri) between 2 and 80),
  teslim_tarihi date not null,
  navlun numeric(14, 2) not null default 0 check (navlun between 0 and 1000000000),
  vade_gun integer not null default 30 check (vade_gun between 0 and 365),
  palet integer not null default 0 check (palet between 0 and 200),
  kg numeric(10, 2) not null default 0 check (kg between 0 and 100000),
  m3 numeric(8, 2) not null default 0 check (m3 between 0 and 500),
  ldm numeric(5, 2) not null default 0 check (ldm between 0 and 30),
  gonderici text not null default '' check (length(gonderici) <= 120),
  alici text not null default '' check (length(alici) <= 120),
  mal_cinsi text not null default '' check (length(mal_cinsi) <= 120),
  check (teslim_tarihi >= yukleme_tarihi)
);
create index sefer_yukleri_sefer on public.sefer_yukleri (sefer_id);
create index sefer_yukleri_firma on public.sefer_yukleri (firma_id);

-- ── Satır düzeyi güvenlik ─────────────────────────────────────────────────────
alter table public.sefer_sayaclari enable row level security;
alter table public.seferler enable row level security;
alter table public.sefer_yukleri enable row level security;

revoke all on public.sefer_sayaclari, public.seferler, public.sefer_yukleri from public, anon, authenticated;
grant select on public.seferler, public.sefer_yukleri to authenticated;
-- Doğrudan yalnızca durum ve silme işareti değişir; geri kalan her şey sefer_kaydet işleviyle yazılır.
grant update (durum, silindi_at) on public.seferler to authenticated;
-- Ekleme (insert) ve silme (delete) yetkisi bilerek verilmedi.

create policy sefer_oku on public.seferler for select to authenticated
  using (firma_id = (select public.firmam()));
create policy sefer_guncelle on public.seferler for update to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim()))
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim()));
create policy sefer_yuk_oku on public.sefer_yukleri for select to authenticated
  using (firma_id = (select public.firmam()));

-- Seferi ve yüklerini tek işlemde kaydeder. p_id boşsa yeni sefer açar ve numara verir;
-- doluysa o seferi günceller. Kimliği gelen yük güncellenir, gelmeyen eklenir, listede olmayan çıkarılır.
-- Araç, sürücü, tedarikçi ve müşteriler aynı firmanın kaydı olmalıdır.
create function public.sefer_kaydet(p_id uuid, p_sefer jsonb, p_yukler jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_id uuid := p_id;
  v_kaynak public.arac_kaynagi := coalesce(p_sefer ->> 'arac_kaynak', 'ozmal');
  v_cekici uuid := nullif(p_sefer ->> 'cekici_id', '')::uuid;
  v_dorse uuid := nullif(p_sefer ->> 'dorse_id', '')::uuid;
  v_surucu uuid := nullif(p_sefer ->> 'surucu_id', '')::uuid;
  v_tedarikci uuid := nullif(p_sefer ->> 'tedarikci_id', '')::uuid;
  v_sira integer;
  v_yuk jsonb;
  v_yuk_id uuid;
  v_n integer := 0;
  v_kalan uuid[] := '{}';
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yazabilirim() then raise exception 'yetki_yok'; end if;
  if p_sefer is null or jsonb_typeof(p_sefer) <> 'object' or p_yukler is null or jsonb_typeof(p_yukler) <> 'array'
    or jsonb_array_length(p_yukler) not between 1 and 40 then
    raise exception 'gecersiz_kayit';
  end if;

  -- Seçilen kayıtlar bu firmanın mı (ve doğru türde mi)?
  if v_kaynak = 'ozmal' then
    v_tedarikci := null;
    if v_cekici is null or v_surucu is null
      or not exists (select 1 from public.araclar a where a.id = v_cekici and a.firma_id = v_firma and a.tur = 'cekici')
      or not exists (select 1 from public.suruculer s where s.id = v_surucu and s.firma_id = v_firma)
      or (v_dorse is not null and not exists (select 1 from public.araclar a where a.id = v_dorse and a.firma_id = v_firma and a.tur = 'dorse')) then
      raise exception 'gecersiz_kayit';
    end if;
  else
    v_cekici := null; v_dorse := null; v_surucu := null;
    if v_tedarikci is null or not exists (select 1 from public.cariler c where c.id = v_tedarikci and c.firma_id = v_firma) then
      raise exception 'gecersiz_kayit';
    end if;
  end if;

  if v_id is null then
    insert into public.sefer_sayaclari as s (firma_id, son) values (v_firma, 1001)
      on conflict (firma_id) do update set son = s.son + 1
      returning son into v_sira;
    insert into public.seferler (firma_id, sira, tur, arac_kaynak, cekici_id, surucu_id, tedarikci_id, ted_plaka)
      values (v_firma, v_sira, (p_sefer ->> 'tur')::public.sefer_turu, v_kaynak, v_cekici, v_surucu, v_tedarikci,
        case when v_kaynak = 'tedarikci' then coalesce(btrim(p_sefer ->> 'ted_plaka'), '') else '' end)
      returning id into v_id;
  elsif not exists (select 1 from public.seferler s where s.id = v_id and s.firma_id = v_firma for update) then
    raise exception 'yetki_yok';
  elsif exists (select 1 from public.seferler s where s.id = v_id and s.silindi_at is not null) then
    -- Silinmiş sefer değiştirilemez; önce geri alınır.
    raise exception 'gecersiz_kayit';
  end if;

  update public.seferler set
    tur = (p_sefer ->> 'tur')::public.sefer_turu,
    durum = coalesce((p_sefer ->> 'durum')::public.sefer_durumu, 'planlandi'),
    para_birimi = coalesce((p_sefer ->> 'para_birimi')::public.para_birimi, 'TRY'),
    kur = coalesce((p_sefer ->> 'kur')::numeric, 1),
    km = (p_sefer ->> 'km')::integer,
    arac_kaynak = v_kaynak,
    cekici_id = v_cekici, dorse_id = v_dorse, surucu_id = v_surucu, tedarikci_id = v_tedarikci,
    ted_plaka = case when v_kaynak = 'tedarikci' then coalesce(btrim(p_sefer ->> 'ted_plaka'), '') else '' end,
    ted_surucu = case when v_kaynak = 'tedarikci' then coalesce(btrim(p_sefer ->> 'ted_surucu'), '') else '' end,
    alis_navlunu = case when v_kaynak = 'tedarikci' then coalesce((p_sefer ->> 'alis_navlunu')::numeric, 0) else 0 end,
    masraf_yakit = coalesce((p_sefer ->> 'masraf_yakit')::numeric, 0),
    masraf_yol = coalesce((p_sefer ->> 'masraf_yol')::numeric, 0),
    masraf_surucu = coalesce((p_sefer ->> 'masraf_surucu')::numeric, 0),
    masraf_diger = coalesce((p_sefer ->> 'masraf_diger')::numeric, 0),
    notlar = coalesce(p_sefer ->> 'notlar', '')
  where id = v_id;

  for v_yuk in select * from jsonb_array_elements(p_yukler) loop
    v_n := v_n + 1;
    v_yuk_id := nullif(v_yuk ->> 'id', '')::uuid;
    if not exists (select 1 from public.cariler c where c.id = nullif(v_yuk ->> 'musteri_id', '')::uuid and c.firma_id = v_firma) then
      raise exception 'gecersiz_kayit';
    end if;
    if v_yuk_id is null then
      insert into public.sefer_yukleri (firma_id, sefer_id, sira, musteri_id, yukleme_yeri, yukleme_tarihi, teslim_yeri, teslim_tarihi)
        values (v_firma, v_id, v_n, (v_yuk ->> 'musteri_id')::uuid, btrim(v_yuk ->> 'yukleme_yeri'), (v_yuk ->> 'yukleme_tarihi')::date,
          btrim(v_yuk ->> 'teslim_yeri'), (v_yuk ->> 'teslim_tarihi')::date)
        returning id into v_yuk_id;
    end if;
    update public.sefer_yukleri set
      sira = v_n,
      musteri_id = (v_yuk ->> 'musteri_id')::uuid,
      yukleme_yeri = btrim(v_yuk ->> 'yukleme_yeri'), yukleme_tarihi = (v_yuk ->> 'yukleme_tarihi')::date,
      teslim_yeri = btrim(v_yuk ->> 'teslim_yeri'), teslim_tarihi = (v_yuk ->> 'teslim_tarihi')::date,
      navlun = coalesce((v_yuk ->> 'navlun')::numeric, 0),
      vade_gun = coalesce((v_yuk ->> 'vade_gun')::integer, 30),
      palet = coalesce((v_yuk ->> 'palet')::integer, 0),
      kg = coalesce((v_yuk ->> 'kg')::numeric, 0),
      m3 = coalesce((v_yuk ->> 'm3')::numeric, 0),
      ldm = coalesce((v_yuk ->> 'ldm')::numeric, 0),
      gonderici = coalesce(btrim(v_yuk ->> 'gonderici'), ''),
      alici = coalesce(btrim(v_yuk ->> 'alici'), ''),
      mal_cinsi = coalesce(btrim(v_yuk ->> 'mal_cinsi'), '')
    where id = v_yuk_id and sefer_id = v_id;
    -- Kimliği gelen yük bu seferin değilse (başka seferin ya da başka firmanın) kayıt geçersizdir.
    if not found then raise exception 'gecersiz_kayit'; end if;
    v_kalan := v_kalan || v_yuk_id;
  end loop;
  delete from public.sefer_yukleri where sefer_id = v_id and id <> all (v_kalan);
  return v_id;
end $$;
revoke all on function public.sefer_kaydet(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.sefer_kaydet(uuid, jsonb, jsonb) to authenticated;
