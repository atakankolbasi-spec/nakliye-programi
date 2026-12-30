-- v2 · 0008 · Program sahibi paneli ve site asistanı
-- Kapsam:
--  · Site asistanı: ziyaretçi sohbetleri, iletişim bilgisi, program sahibinin yanıtı.
--  · Program sahibi paneli: firma kullanım özeti, firma notu, ödeme defteri, asistan ayarı.
-- Kurallar:
--  · Ziyaretçi yalnızca kendi sohbetini (tahmin edilemeyen sohbet numarasıyla) okur ve yazar.
--  · Sohbetlerin tamamını, ödemeleri, notları ve özetleri yalnızca program sahibi görür.
--  · Firmaların kayıtlarına, kullanıcılarına ve şifrelerine dokunmaz; mevcut tabloları değiştirmez.
--  · Ödeme defteri yalnızca kayıt tutar; ödeme almaz.
-- 0001–0007'den sonra çalıştırılır. Kendiliğinden çalışmaz.

-- ── Site asistanı ────────────────────────────────────────────────────────────
create table public.sohbet_kisi (
  zid uuid primary key,
  ad text check (ad is null or length(ad) <= 120),
  telefon text check (telefon is null or length(telefon) <= 40),
  eposta text check (eposta is null or length(eposta) <= 160),
  firma text check (firma is null or length(firma) <= 160),
  dil text not null default 'tr' check (dil ~ '^[a-z]{2}$'),
  -- Program sahibi sohbete girince asistan susar.
  asistan boolean not null default true,
  arsiv boolean not null default false,
  okunmamis integer not null default 0,
  notu text check (notu is null or length(notu) <= 2000),
  son_metin text,
  son_kim text,
  olusturuldu timestamptz not null default now(),
  son timestamptz not null default now()
);
create index sohbet_kisi_son on public.sohbet_kisi (son desc);

-- kim: m = ziyaretçi, a = asistan, y = program sahibi
create table public.sohbet_mesaj (
  id bigint generated always as identity primary key,
  zid uuid not null references public.sohbet_kisi (zid) on delete cascade,
  kim text not null check (kim in ('m', 'a', 'y')),
  metin text not null check (length(btrim(metin)) between 1 and 2000),
  t timestamptz not null default now()
);
create index sohbet_mesaj_zid on public.sohbet_mesaj (zid, id);

create table public.platform_ayar (
  anahtar text primary key check (anahtar ~ '^[a-z_]{2,40}$'),
  deger jsonb not null,
  degisti timestamptz not null default now()
);
insert into public.platform_ayar (anahtar, deger) values
  ('asistan', '{"acik": true, "ek_bilgi": "", "karsilama": ""}');

-- ── Program sahibi paneli ────────────────────────────────────────────────────
create type public.odeme_suresi as enum ('1ay', '6ay', '12ay', 'sinirsiz', 'diger');

create table public.platform_odemeler (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  tarih date not null default public.bugun(),
  tutar numeric(12, 2) not null check (tutar > 0 and tutar <= 10000000),
  para text not null default 'EUR' check (para in ('EUR', 'USD', 'TRY')),
  sure public.odeme_suresi not null,
  notu text check (notu is null or length(notu) <= 500),
  olusturuldu timestamptz not null default now()
);
create index platform_odemeler_firma on public.platform_odemeler (firma_id, tarih desc);

create table public.platform_firma_notu (
  firma_id uuid primary key references public.firmalar (id) on delete cascade,
  yetkili text check (yetkili is null or length(yetkili) <= 120),
  telefon text check (telefon is null or length(telefon) <= 40),
  eposta text check (eposta is null or length(eposta) <= 160),
  notu text check (notu is null or length(notu) <= 4000),
  degisti timestamptz not null default now()
);

alter table public.sohbet_kisi enable row level security;
alter table public.sohbet_mesaj enable row level security;
alter table public.platform_ayar enable row level security;
alter table public.platform_odemeler enable row level security;
alter table public.platform_firma_notu enable row level security;
revoke all on public.sohbet_kisi, public.sohbet_mesaj, public.platform_ayar, public.platform_odemeler, public.platform_firma_notu
  from public, anon, authenticated;
grant select on public.sohbet_kisi, public.sohbet_mesaj, public.platform_ayar, public.platform_odemeler, public.platform_firma_notu
  to authenticated;
create policy sahip_oku on public.sohbet_kisi for select to authenticated using ((select public.platformdayim()));
create policy sahip_oku on public.sohbet_mesaj for select to authenticated using ((select public.platformdayim()));
create policy sahip_oku on public.platform_ayar for select to authenticated using ((select public.platformdayim()));
create policy sahip_oku on public.platform_odemeler for select to authenticated using ((select public.platformdayim()));
create policy sahip_oku on public.platform_firma_notu for select to authenticated using ((select public.platformdayim()));

create function public.sahip_gerek() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if not public.platformdayim() then raise exception 'yetki_yok'; end if;
end $$;

-- ── Ziyaretçi işlevleri (girişsiz) ───────────────────────────────────────────
-- Sohbet yoksa açar. Günlük yeni sohbet sayısı sınırlıdır (taşkın koruması).
create function public.sohbet_ac(p_zid uuid, p_dil text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_zid is null then raise exception 'gecersiz_kayit'; end if;
  if exists (select 1 from public.sohbet_kisi where zid = p_zid) then return; end if;
  if (select count(*) from public.sohbet_kisi where olusturuldu > now() - interval '1 day') >= 600 then
    raise exception 'cok_fazla';
  end if;
  insert into public.sohbet_kisi (zid, dil)
    values (p_zid, case when p_dil ~ '^[a-z]{2}$' then p_dil else 'tr' end)
    on conflict do nothing;
end $$;

-- Ziyaretçinin ya da asistanın mesajını yazar. Dönen: {id, asistan}.
create function public.sohbet_yaz(p_zid uuid, p_kim text, p_metin text, p_dil text default 'tr') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_metin text := left(btrim(coalesce(p_metin, '')), 2000);
  v_id bigint;
  v_asistan boolean;
begin
  if p_kim is null or p_kim not in ('m', 'a') or v_metin = '' then raise exception 'gecersiz_kayit'; end if;
  perform public.sohbet_ac(p_zid, p_dil);
  perform 1 from public.sohbet_kisi where zid = p_zid for update;
  if (select count(*) from public.sohbet_mesaj where zid = p_zid and t > now() - interval '1 day') >= 160
     or (select count(*) from public.sohbet_mesaj where t > now() - interval '1 day') >= 6000 then
    raise exception 'cok_fazla';
  end if;
  insert into public.sohbet_mesaj (zid, kim, metin) values (p_zid, p_kim, v_metin) returning id into v_id;
  update public.sohbet_kisi k set
      son = now(), son_metin = left(v_metin, 160), son_kim = p_kim,
      okunmamis = case when p_kim = 'm' then k.okunmamis + 1 else k.okunmamis end,
      arsiv = case when p_kim = 'm' then false else k.arsiv end
    where k.zid = p_zid returning k.asistan into v_asistan;
  return jsonb_build_object('id', v_id, 'asistan', v_asistan);
end $$;

-- Ziyaretçi kendi sohbetini okur. Dönen: {asistan, mesajlar: [{id, kim, metin, t}]}.
create function public.sohbet_oku(p_zid uuid, p_sonra bigint default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'asistan', coalesce((select asistan from public.sohbet_kisi where zid = p_zid), true),
    'mesajlar', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kim', m.kim, 'metin', m.metin, 't', m.t) order by m.id)
                            from (select * from public.sohbet_mesaj where zid = p_zid and id > coalesce(p_sonra, 0)
                                   order by id desc limit 200) m), '[]'::jsonb))
$$;

-- Ziyaretçi iletişim bilgisini bırakır; program sahibine okunmamış olarak düşer.
create function public.sohbet_iletisim(p_zid uuid, p_ad text, p_telefon text, p_eposta text default null, p_firma text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ad text := nullif(left(btrim(coalesce(p_ad, '')), 120), '');
  v_tel text := nullif(left(btrim(coalesce(p_telefon, '')), 40), '');
  v_eposta text := nullif(left(btrim(coalesce(p_eposta, '')), 160), '');
begin
  if v_ad is null or (v_tel is null and v_eposta is null) then raise exception 'gecersiz_kayit'; end if;
  if v_tel is not null and v_tel !~ '^[0-9+() -]{7,40}$' then raise exception 'gecersiz_kayit'; end if;
  if v_eposta is not null and v_eposta !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'gecersiz_kayit'; end if;
  perform public.sohbet_ac(p_zid, 'tr');
  update public.sohbet_kisi k set
      ad = v_ad, telefon = v_tel, eposta = v_eposta, firma = nullif(left(btrim(coalesce(p_firma, '')), 160), ''),
      son = now(), okunmamis = k.okunmamis + 1, arsiv = false
    where k.zid = p_zid;
end $$;

-- Asistanın herkese açık ayarı (açık mı, ek bilgi, karşılama).
create function public.asistan_ayar() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select deger from public.platform_ayar where anahtar = 'asistan'), '{"acik": true}'::jsonb)
$$;

-- ── Program sahibi işlevleri ─────────────────────────────────────────────────
create function public.platform_sohbet_yanit(p_zid uuid, p_metin text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_metin text := left(btrim(coalesce(p_metin, '')), 2000);
  v_id bigint;
begin
  perform public.sahip_gerek();
  if v_metin = '' or not exists (select 1 from public.sohbet_kisi where zid = p_zid) then raise exception 'gecersiz_kayit'; end if;
  insert into public.sohbet_mesaj (zid, kim, metin) values (p_zid, 'y', v_metin) returning id into v_id;
  update public.sohbet_kisi set son = now(), son_metin = left(v_metin, 160), son_kim = 'y', okunmamis = 0, asistan = false
    where zid = p_zid;
  return v_id;
end $$;

-- Boş bırakılan aynı kalır. p_okundu doğruysa okunmamış sayısı sıfırlanır.
create function public.platform_sohbet_guncelle(
  p_zid uuid, p_asistan boolean default null, p_arsiv boolean default null, p_notu text default null, p_okundu boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  update public.sohbet_kisi k set
      asistan = coalesce(p_asistan, k.asistan), arsiv = coalesce(p_arsiv, k.arsiv),
      notu = case when p_notu is null then k.notu else nullif(left(btrim(p_notu), 2000), '') end,
      okunmamis = case when coalesce(p_okundu, false) then 0 else k.okunmamis end
    where k.zid = p_zid;
  if not found then raise exception 'gecersiz_kayit'; end if;
end $$;

create function public.platform_sohbet_sil(p_zid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  delete from public.sohbet_kisi where zid = p_zid;
  if not found then raise exception 'gecersiz_kayit'; end if;
end $$;

create function public.platform_asistan_ayar_yaz(p_acik boolean, p_ek_bilgi text, p_karsilama text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  if p_acik is null then raise exception 'gecersiz_kayit'; end if;
  insert into public.platform_ayar (anahtar, deger) values ('asistan', jsonb_build_object(
      'acik', p_acik, 'ek_bilgi', left(btrim(coalesce(p_ek_bilgi, '')), 3000), 'karsilama', left(btrim(coalesce(p_karsilama, '')), 300)))
    on conflict (anahtar) do update set deger = excluded.deger, degisti = now();
end $$;

create function public.platform_odeme_ekle(
  p_firma uuid, p_tarih date, p_tutar numeric, p_para text, p_sure public.odeme_suresi, p_notu text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform public.sahip_gerek();
  if p_tarih is null or p_tarih > public.bugun() + 1 or p_tarih < date '2020-01-01' then raise exception 'gecersiz_kayit'; end if;
  insert into public.platform_odemeler (firma_id, tarih, tutar, para, sure, notu)
    values (p_firma, p_tarih, p_tutar, coalesce(p_para, 'EUR'), p_sure, nullif(left(btrim(coalesce(p_notu, '')), 500), ''))
    returning id into v_id;
  return v_id;
exception
  when check_violation or not_null_violation or foreign_key_violation or numeric_value_out_of_range then
    raise exception 'gecersiz_kayit';
end $$;

create function public.platform_odeme_sil(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  delete from public.platform_odemeler where id = p_id;
  if not found then raise exception 'gecersiz_kayit'; end if;
end $$;

create function public.platform_firma_not_yaz(p_firma uuid, p_yetkili text, p_telefon text, p_eposta text, p_notu text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  insert into public.platform_firma_notu (firma_id, yetkili, telefon, eposta, notu)
    values (p_firma, nullif(left(btrim(coalesce(p_yetkili, '')), 120), ''), nullif(left(btrim(coalesce(p_telefon, '')), 40), ''),
            nullif(left(btrim(coalesce(p_eposta, '')), 160), ''), nullif(left(btrim(coalesce(p_notu, '')), 4000), ''))
    on conflict (firma_id) do update set
      yetkili = excluded.yetkili, telefon = excluded.telefon, eposta = excluded.eposta, notu = excluded.notu, degisti = now();
exception when foreign_key_violation then raise exception 'gecersiz_kayit';
end $$;

-- Firma firma kullanım özeti: kullanıcı sayıları, kayıt sayısı, son hareket, ödeme toplamı.
-- Kayıtların içeriği dönmez; yalnızca sayılar ve tarihler.
create function public.platform_ozet() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sahip_gerek();
  return jsonb_build_object(
    'firmalar', coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'uye', (select count(*) from public.uyeler u where u.firma_id = f.id and u.etkin),
        'surucu', (select count(*) from public.uyeler u where u.firma_id = f.id and u.etkin and u.rol = 'surucu'),
        'kapali_uye', (select count(*) from public.uyeler u where u.firma_id = f.id and not u.etkin),
        'sube', (select count(*) from public.subeler s where s.firma_id = f.id and not s.arsiv),
        'kayit', (select count(*) from public.kayit_deposu k where k.firma_id = f.id and k.kayit not like '#%'),
        'son_hareket', (select max(k.degisti) from public.kayit_deposu k where k.firma_id = f.id),
        'odeme', (select coalesce(jsonb_object_agg(o.para, o.toplam), '{}'::jsonb)
                    from (select para, sum(tutar) as toplam from public.platform_odemeler where firma_id = f.id group by para) o),
        'son_odeme', (select max(tarih) from public.platform_odemeler where firma_id = f.id)))
      from public.firmalar f), '[]'::jsonb),
    'okunmamis', (select count(*) from public.sohbet_kisi where okunmamis > 0 and not arsiv),
    'sohbet', (select count(*) from public.sohbet_kisi where not arsiv));
end $$;

revoke all on function public.sahip_gerek() from public, anon, authenticated;
revoke all on function public.sohbet_ac(uuid, text) from public, anon, authenticated;
revoke all on function public.sohbet_yaz(uuid, text, text, text) from public;
revoke all on function public.sohbet_oku(uuid, bigint) from public;
revoke all on function public.sohbet_iletisim(uuid, text, text, text, text) from public;
revoke all on function public.asistan_ayar() from public;
grant execute on function public.sohbet_yaz(uuid, text, text, text) to anon, authenticated;
grant execute on function public.sohbet_oku(uuid, bigint) to anon, authenticated;
grant execute on function public.sohbet_iletisim(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.asistan_ayar() to anon, authenticated;
revoke all on function public.platform_sohbet_yanit(uuid, text) from public, anon;
revoke all on function public.platform_sohbet_guncelle(uuid, boolean, boolean, text, boolean) from public, anon;
revoke all on function public.platform_sohbet_sil(uuid) from public, anon;
revoke all on function public.platform_asistan_ayar_yaz(boolean, text, text) from public, anon;
revoke all on function public.platform_odeme_ekle(uuid, date, numeric, text, public.odeme_suresi, text) from public, anon;
revoke all on function public.platform_odeme_sil(uuid) from public, anon;
revoke all on function public.platform_firma_not_yaz(uuid, text, text, text, text) from public, anon;
revoke all on function public.platform_ozet() from public, anon;
