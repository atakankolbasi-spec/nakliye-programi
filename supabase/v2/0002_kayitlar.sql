-- v2 · 0002 · İş kayıtları: müşteri, taşıyıcı, araç, sürücü, sipariş, sefer, teklif, gider, ödeme, gümrük takibi
-- Her kayıt ayrı satırdır; iki kişi aynı anda farklı kayıtlarla çalışabilir.
-- Kurallar:
--  · Firma istemciden alınmaz; kaydı giren üyenin firması yazılır ve sonradan değişmez.
--  · Okuma: üyenin ekran ve şube yetkisine göre. Yazma: o ekranda kayıt girme yetkisi olana.
--  · Silme yoktur; kayıt arşivlenir. Her ekleme ve değişiklik etkinlik kaydına düşer.
--  · Bir kayıt başka firmanın kaydına bağlanamaz (bağlar firma ile birlikte denetlenir).

create type public.para_birimi as enum ('TRY', 'EUR', 'USD', 'GBP');

-- Ortak sütunlar her tabloda aynıdır.
create table public.musteriler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  ad text not null check (length(btrim(ad)) between 2 and 160),
  sehir text not null default '' check (length(sehir) <= 80),
  tur text not null default 'musteri' check (tur in ('musteri', 'gonderici', 'alici')),
  vergi_no text not null default '' check (length(vergi_no) <= 20),
  vade_gun integer not null default 30 check (vade_gun between 0 and 365),
  adresler jsonb not null default '[]' check (jsonb_typeof(adresler) = 'array' and pg_column_size(adresler) <= 20000),
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 20000),
  unique (firma_id, id),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id)
);

create table public.tasiyicilar (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  ad text not null check (length(btrim(ad)) between 2 and 160),
  sehir text not null default '' check (length(sehir) <= 80),
  vade_gun integer not null default 30 check (vade_gun between 0 and 365),
  banka text not null default '' check (length(banka) <= 80),
  iban text not null default '' check (length(iban) <= 40),
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 20000),
  unique (firma_id, id),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id)
);

create table public.araclar (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  plaka text not null check (length(btrim(plaka)) between 4 and 15),
  dorse_plaka text not null default '' check (length(dorse_plaka) <= 15),
  tasiyici_id uuid,
  kapasite_kg integer not null default 24000 check (kapasite_kg between 0 and 100000),
  muayene date, sigorta date,
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 20000),
  unique (firma_id, id),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, tasiyici_id) references public.tasiyicilar (firma_id, id)
);
create unique index araclar_plaka on public.araclar (firma_id, upper(replace(plaka, ' ', ''))) where not arsiv;

create table public.suruculer (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  ad text not null check (length(btrim(ad)) between 2 and 120),
  telefon text not null default '' check (length(telefon) <= 30),
  tasiyici_id uuid,
  ehliyet text not null default '' check (length(ehliyet) <= 20),
  ehliyet_bitis date, saglik_bitis date,
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 20000),
  unique (firma_id, id),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, tasiyici_id) references public.tasiyicilar (firma_id, id)
);
alter table public.uyeler add foreign key (firma_id, surucu_id) references public.suruculer (firma_id, id);
create unique index uyeler_surucu on public.uyeler (surucu_id) where surucu_id is not null;

create table public.teklifler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  no integer not null,
  musteri_id uuid not null,
  cikis text not null check (length(btrim(cikis)) between 2 and 120),
  varis text not null check (length(btrim(varis)) between 2 and 120),
  tutar numeric(14, 2) not null check (tutar >= 0),
  para_birimi public.para_birimi not null default 'TRY',
  gecerlilik date,
  durum text not null default 'acik' check (durum in ('acik', 'kabul', 'red', 'siparis')),
  notlar text not null default '' check (length(notlar) <= 2000),
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 20000),
  unique (firma_id, id), unique (firma_id, no),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, musteri_id) references public.musteriler (firma_id, id)
);

create table public.siparisler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  no integer not null,
  musteri_id uuid not null,
  teklif_id uuid,
  cikis text not null check (length(btrim(cikis)) between 2 and 120),
  varis text not null check (length(btrim(varis)) between 2 and 120),
  uluslararasi boolean not null default false,
  kg numeric(10, 2) not null default 0 check (kg between 0 and 100000),
  palet integer not null default 0 check (palet between 0 and 200),
  m3 numeric(8, 2) not null default 0 check (m3 between 0 and 1000),
  ldm numeric(5, 2) not null default 0 check (ldm between 0 and 30),
  tutar numeric(14, 2) not null default 0 check (tutar >= 0),
  para_birimi public.para_birimi not null default 'TRY',
  kur numeric(12, 4) not null default 1 check (kur > 0),
  tarih date not null default public.bugun(),
  teslim_tarihi date, vade date,
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'planlandi', 'yolda', 'teslim', 'iptal')),
  notlar text not null default '' check (length(notlar) <= 2000),
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 40000),
  unique (firma_id, id), unique (firma_id, no),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, musteri_id) references public.musteriler (firma_id, id),
  foreign key (firma_id, teklif_id) references public.teklifler (firma_id, id)
);

create table public.seferler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  no integer not null,
  arac_id uuid, surucu_id uuid, tasiyici_id uuid,
  uluslararasi boolean not null default false,
  durum text not null default 'planlandi' check (durum in ('planlandi', 'yuklendi', 'yolda', 'teslim', 'iptal')),
  cikis_tarihi date,
  maliyet numeric(14, 2) not null default 0 check (maliyet >= 0),
  para_birimi public.para_birimi not null default 'TRY',
  kur numeric(12, 4) not null default 1 check (kur > 0),
  odeme_vadesi date,
  yukleme_plani jsonb check (yukleme_plani is null or pg_column_size(yukleme_plani) <= 200000),
  notlar text not null default '' check (length(notlar) <= 2000),
  ek jsonb not null default '{}' check (jsonb_typeof(ek) = 'object' and pg_column_size(ek) <= 40000),
  unique (firma_id, id), unique (firma_id, no),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, arac_id) references public.araclar (firma_id, id),
  foreign key (firma_id, surucu_id) references public.suruculer (firma_id, id),
  foreign key (firma_id, tasiyici_id) references public.tasiyicilar (firma_id, id)
);
create index seferler_surucu on public.seferler (surucu_id) where surucu_id is not null;

-- Bir sipariş aynı anda tek sefere bağlanır; seferde boşaltma sırası tutulur.
create table public.sefer_siparisleri (
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sefer_id uuid not null, siparis_id uuid not null,
  bosaltma_sira integer not null default 1 check (bosaltma_sira between 1 and 60),
  primary key (sefer_id, siparis_id), unique (siparis_id),
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id),
  foreign key (firma_id, siparis_id) references public.siparisler (firma_id, id)
);

create table public.giderler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  sefer_id uuid, arac_id uuid,
  tur text not null check (tur in ('yakit', 'yol', 'harcirah', 'bakim', 'gumruk', 'diger')),
  tutar numeric(14, 2) not null check (tutar > 0),
  para_birimi public.para_birimi not null default 'TRY',
  kur numeric(12, 4) not null default 1 check (kur > 0),
  tarih date not null default public.bugun(),
  aciklama text not null default '' check (length(aciklama) <= 500),
  unique (firma_id, id),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id),
  foreign key (firma_id, arac_id) references public.araclar (firma_id, id)
);

-- Tahsilat (müşteriden) ya da ödeme (taşıyıcıya).
create table public.odemeler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  yon text not null check (yon in ('tahsilat', 'odeme')),
  musteri_id uuid, tasiyici_id uuid, siparis_id uuid, sefer_id uuid,
  tutar numeric(14, 2) not null check (tutar > 0),
  para_birimi public.para_birimi not null default 'TRY',
  kur numeric(12, 4) not null default 1 check (kur > 0),
  tarih date not null default public.bugun(),
  aciklama text not null default '' check (length(aciklama) <= 500),
  unique (firma_id, id),
  check ((yon = 'tahsilat' and musteri_id is not null and tasiyici_id is null and sefer_id is null)
      or (yon = 'odeme' and tasiyici_id is not null and musteri_id is null and siparis_id is null)),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, musteri_id) references public.musteriler (firma_id, id),
  foreign key (firma_id, tasiyici_id) references public.tasiyicilar (firma_id, id),
  foreign key (firma_id, siparis_id) references public.siparisler (firma_id, id),
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id)
);

create table public.gumruk_takip (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sube_id uuid, arsiv boolean not null default false,
  olusturan uuid default auth.uid(), olusturuldu timestamptz not null default now(), guncellendi timestamptz not null default now(),
  mrn text not null check (mrn ~ '^[0-9]{2}[A-Z]{2}[A-Z0-9]{14}$'),
  tur text not null check (tur in ('T1', 'T2')),
  sefer_id uuid,
  durum text not null default '' check (length(durum) <= 200),
  olaylar jsonb not null default '[]' check (jsonb_typeof(olaylar) = 'array' and pg_column_size(olaylar) <= 100000),
  unique (firma_id, id), unique (firma_id, mrn),
  foreign key (firma_id, sube_id) references public.subeler (firma_id, id),
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id)
);

-- Firma başına sıra numaraları (sipariş, sefer, teklif).
create table public.sayaclar (
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  tur text not null, son integer not null default 0,
  primary key (firma_id, tur)
);

-- Kim, neyi, ne zaman ekledi ya da değiştirdi.
create table public.etkinlik (
  id bigint generated always as identity primary key,
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  kullanici_id uuid, tablo text not null, kayit_id uuid, islem text not null,
  zaman timestamptz not null default now()
);
create index etkinlik_firma on public.etkinlik (firma_id, id desc);

-- ── Ortak tetikleyiciler ─────────────────────────────────────────────────────
-- Eklemede firmayı üyeden alır ve sıra numarası verir; değişiklikte firmayı, numarayı
-- ve ilk kaydedeni korur.
create function public.kayit_once() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_uye boolean := (select auth.uid()) is not null;
begin
  if tg_op = 'INSERT' then
    if v_uye then
      new.firma_id := public.firmam();
      new.olusturan := (select auth.uid());
      new.olusturuldu := now();
    end if;
    if new.firma_id is null then raise exception 'yetki_yok'; end if;
    if tg_argv[0] is not null then
      insert into public.sayaclar as s (firma_id, tur, son) values (new.firma_id, tg_argv[0], 1)
        on conflict (firma_id, tur) do update set son = s.son + 1 returning s.son into new.no;
    end if;
  else
    new.firma_id := old.firma_id;
    new.olusturan := old.olusturan;
    new.olusturuldu := old.olusturuldu;
    if tg_argv[0] is not null then new.no := old.no; end if;
  end if;
  new.guncellendi := now();
  return new;
end $$;

create function public.kayit_sonra() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.etkinlik (firma_id, kullanici_id, tablo, kayit_id, islem)
    values (new.firma_id, (select auth.uid()), tg_table_name, new.id,
            case when tg_op = 'INSERT' then 'ekledi'
                 when new.arsiv and not old.arsiv then 'arsivledi'
                 when old.arsiv and not new.arsiv then 'geri_aldi' else 'degistirdi' end);
  return null;
end $$;

-- Paketin araç sınırı: arşivde olmayan araç sayısı sınırı geçemez.
create function public.arac_siniri() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_sinir integer;
begin
  if new.arsiv or (tg_op = 'UPDATE' and not old.arsiv) then return new; end if;
  select arac_siniri into v_sinir from public.firmalar where id = new.firma_id for update;
  if (select count(*) from public.araclar a where a.firma_id = new.firma_id and not a.arsiv and a.id <> new.id) >= v_sinir then
    raise exception 'arac_siniri';
  end if;
  return new;
end $$;
create trigger z_arac_siniri before insert or update on public.araclar for each row execute function public.arac_siniri();

-- Sefer–sipariş bağında firma istemciden alınmaz; seferden okunur.
create function public.sefer_siparis_once() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.firma_id := old.firma_id; new.sefer_id := old.sefer_id; new.siparis_id := old.siparis_id;
    return new;
  end if;
  select s.firma_id into new.firma_id from public.seferler s
   where s.id = new.sefer_id and ((select auth.uid()) is null or s.firma_id = public.firmam());
  if new.firma_id is null then raise exception 'yetki_yok'; end if;
  return new;
end $$;
create trigger sefer_siparis_once before insert or update on public.sefer_siparisleri
  for each row execute function public.sefer_siparis_once();

-- ── Yetkiler ve kurallar (her tablo için aynı kalıp) ─────────────────────────
-- oku: bu ekranlardan birini gören okur · yaz: bu ekranda kayıt girebilen yazar · sayac: sıra numarası türü
do $$
declare
  t record;
begin
  for t in select * from (values
      ('musteriler',   array['musteriler', 'siparisler', 'seferler', 'teklifler', 'finans', 'raporlar'], 'musteriler', null),
      ('tasiyicilar',  array['tasiyicilar', 'seferler', 'filo', 'suruculer', 'finans', 'raporlar'],      'tasiyicilar', null),
      ('araclar',      array['filo', 'seferler', 'yukleme', 'raporlar'],                                  'filo', null),
      ('suruculer',    array['suruculer', 'seferler', 'raporlar'],                                        'suruculer', null),
      ('teklifler',    array['teklifler', 'raporlar'],                                                    'teklifler', 'teklif'),
      ('siparisler',   array['siparisler', 'seferler', 'yukleme', 'finans', 'raporlar'],                  'siparisler', 'siparis'),
      ('seferler',     array['seferler', 'yukleme', 'gumruk', 'finans', 'raporlar'],                      'seferler', 'sefer'),
      ('giderler',     array['finans', 'raporlar'],                                                       'finans', null),
      ('odemeler',     array['finans', 'raporlar'],                                                       'finans', null),
      ('gumruk_takip', array['gumruk'],                                                                   'gumruk', null)
    ) as x(tablo, oku, yaz, sayac)
  loop
    execute format('alter table public.%I enable row level security', t.tablo);
    execute format('revoke all on public.%I from public, anon, authenticated', t.tablo);
    execute format('grant select, insert, update on public.%I to authenticated', t.tablo);
    execute format($p$create policy oku on public.%I for select to authenticated
      using (firma_id = (select public.firmam()) and (select public.gorebilirim(variadic %L::text[])) and (select public.subem(sube_id)))$p$, t.tablo, t.oku);
    execute format($p$create policy ekle on public.%I for insert to authenticated
      with check (firma_id = (select public.firmam()) and (select public.yazabilirim(%L)) and (select public.subem(sube_id)))$p$, t.tablo, t.yaz);
    execute format($p$create policy guncelle on public.%I for update to authenticated
      using (firma_id = (select public.firmam()) and (select public.yazabilirim(%L)) and (select public.subem(sube_id)))
      with check (firma_id = (select public.firmam()) and (select public.subem(sube_id)))$p$, t.tablo, t.yaz);
    if t.sayac is null then
      execute format('create trigger a_kayit_once before insert or update on public.%I for each row execute function public.kayit_once()', t.tablo);
    else
      execute format('create trigger a_kayit_once before insert or update on public.%I for each row execute function public.kayit_once(%L)', t.tablo, t.sayac);
    end if;
    execute format('create trigger kayit_sonra after insert or update on public.%I for each row execute function public.kayit_sonra()', t.tablo);
  end loop;
end $$;

alter table public.sefer_siparisleri enable row level security;
alter table public.sayaclar enable row level security;
alter table public.etkinlik enable row level security;
revoke all on public.sefer_siparisleri, public.sayaclar, public.etkinlik from public, anon, authenticated;
grant select, insert, delete on public.sefer_siparisleri to authenticated;
grant update (bosaltma_sira) on public.sefer_siparisleri to authenticated;
grant select on public.etkinlik to authenticated;

create policy oku on public.sefer_siparisleri for select to authenticated
  using (firma_id = (select public.firmam()) and (select public.gorebilirim('seferler', 'siparisler', 'yukleme', 'finans', 'raporlar')));
create policy ekle on public.sefer_siparisleri for insert to authenticated
  with check (firma_id = (select public.firmam()) and (select public.yazabilirim('seferler')));
create policy guncelle on public.sefer_siparisleri for update to authenticated
  using (firma_id = (select public.firmam()) and ((select public.yazabilirim('seferler')) or (select public.yazabilirim('yukleme'))))
  with check (firma_id = (select public.firmam()));
create policy cikar on public.sefer_siparisleri for delete to authenticated
  using (firma_id = (select public.firmam()) and (select public.yazabilirim('seferler')));
-- Etkinlik kaydını yalnızca yönetici görür; kimse elle yazamaz.
create policy oku on public.etkinlik for select to authenticated
  using (firma_id = (select public.firmam()) and (select public.yoneticiyim()));

-- ── Sürücü: yalnızca kendi seferleri ─────────────────────────────────────────
create function public.surucu_bagla(p_kullanici uuid, p_surucu uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yoneticiyim() then raise exception 'yetki_yok'; end if;
  update public.uyeler u set surucu_id = p_surucu
    where u.kullanici_id = p_kullanici and u.firma_id = v_firma and u.rol = 'surucu'
      and (p_surucu is null or exists (select 1 from public.suruculer s where s.id = p_surucu and s.firma_id = v_firma));
  if not found then raise exception 'gecersiz_kayit'; end if;
exception when unique_violation then raise exception 'zaten_var';
end $$;

-- Sürücünün arşivde olmayan seferleri ve yükleri; ücret ve maliyet bilgisi verilmez.
create function public.surucu_seferlerim() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'no', s.no, 'durum', s.durum, 'cikis_tarihi', s.cikis_tarihi,
      'plaka', (select a.plaka from public.araclar a where a.id = s.arac_id),
      'yukler', (select coalesce(jsonb_agg(jsonb_build_object(
                    'no', p.no, 'cikis', p.cikis, 'varis', p.varis, 'teslim_tarihi', p.teslim_tarihi,
                    'kg', p.kg, 'palet', p.palet, 'sira', b.bosaltma_sira) order by b.bosaltma_sira), '[]')
                   from public.sefer_siparisleri b join public.siparisler p on p.id = b.siparis_id
                  where b.sefer_id = s.id)) order by s.cikis_tarihi desc nulls last, s.no desc), '[]')
    from public.seferler s join public.uyeler u on u.surucu_id = s.surucu_id
   where u.kullanici_id = (select auth.uid()) and u.etkin and u.rol = 'surucu'
     and s.firma_id = u.firma_id and not s.arsiv and s.durum <> 'iptal'
$$;

-- Sürücü kendi seferinin durumunu ilerletir (geri alamaz, iptal edemez).
create function public.surucu_durum_bildir(p_sefer uuid, p_durum text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_sira constant text[] := array['planlandi', 'yuklendi', 'yolda', 'teslim'];
  v_eski text;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  select s.durum into v_eski from public.seferler s join public.uyeler u on u.surucu_id = s.surucu_id
   where s.id = p_sefer and u.kullanici_id = (select auth.uid()) and u.etkin and u.rol = 'surucu'
     and s.firma_id = u.firma_id and not s.arsiv for update of s;
  if not found or not public.firma_acik() then raise exception 'yetki_yok'; end if;
  if array_position(v_sira, p_durum) is null or array_position(v_sira, v_eski) is null
     or array_position(v_sira, p_durum) <= array_position(v_sira, v_eski) then
    raise exception 'gecersiz_kayit';
  end if;
  update public.seferler set durum = p_durum where id = p_sefer;
end $$;

revoke all on function public.surucu_bagla(uuid, uuid) from public, anon;
revoke all on function public.surucu_seferlerim() from public, anon;
revoke all on function public.surucu_durum_bildir(uuid, text) from public, anon;
revoke all on function public.kayit_once() from public, anon, authenticated;
revoke all on function public.kayit_sonra() from public, anon, authenticated;
revoke all on function public.arac_siniri() from public, anon, authenticated;
revoke all on function public.sefer_siparis_once() from public, anon, authenticated;
