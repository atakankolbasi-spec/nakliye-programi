-- Kayıt deposu: program ekranlarının kayıtları firma firma, kayıt kayıt saklanır.
-- Her satır bir kayıttır (bir sipariş, bir araç ...). Firmalar birbirinin satırını göremez;
-- personel yalnızca yetkili olduğu ekranların listelerini okur ve yazar.
-- Yeni projede, 0001–0004'ten sonra çalıştırılır. Kendiliğinden çalışmaz.

create table public.kayit_deposu (
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  alan text not null check (alan ~ '^[A-Za-z0-9_.-]{1,60}(/[A-Za-z0-9_.-]{1,60})?$'),
  kayit text not null check (length(kayit) between 1 and 120),
  veri jsonb not null,
  surum bigint not null default 1,
  degisti timestamptz not null default now(),
  degistiren uuid,
  primary key (firma_id, alan, kayit)
);
alter table public.kayit_deposu enable row level security;
revoke all on public.kayit_deposu from public, anon, authenticated;

-- Yeni firmanın deposu boş başlamaz: sürüm bilgisi ve MERKEZ şubesi hazır gelir. Böylece ilk gün
-- aynı anda çalışan iki kişinin ilk kayıtları birbiriyle çakışmaz.
create function public.firma_depo_baslat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.kayit_deposu (firma_id, alan, kayit, veri) values
    (new.id, 'ana', '#tum', '{"version": 1, "companyId": "demo-a"}'),
    (new.id, 'ana/branches', '#sira', '["b1"]'),
    (new.id, 'ana/branches', 'b1', '{"id": "b1", "name": "MERKEZ", "city": "MERKEZ", "archived": false}');
  return new;
end;
$$;
revoke all on function public.firma_depo_baslat() from public, anon, authenticated;
create trigger firma_depo_baslat after insert on public.firmalar
  for each row execute function public.firma_depo_baslat();

-- Bir listeyi hangi ekranların sahibi okuyabilir. null: firmadaki her yönetici ve personel.
-- Boş dizi: yalnızca yönetici.
create function public.alan_okuyanlar(p_alan text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_alan in ('ana', 'ana/branches', 'ana/activity') then null
    when p_alan = 'ana/orders' then array['siparisler', 'seferler', 'yukleme', 'finans', 'raporlar', 'gumruk', 'teklifler']
    when p_alan = 'ana/trips' then array['seferler', 'siparisler', 'yukleme', 'finans', 'raporlar', 'gumruk']
    when p_alan = 'ana/routeDetails' then array['seferler', 'siparisler']
    when p_alan = 'ana/vehicles' then array['filo', 'seferler', 'yukleme', 'raporlar']
    when p_alan = 'ana/drivers' then array['suruculer', 'seferler', 'filo', 'raporlar']
    when p_alan = 'ana/customers' then array['musteriler', 'siparisler', 'seferler', 'teklifler', 'finans', 'raporlar']
    when p_alan = 'ana/carriers' then array['tasiyicilar', 'seferler', 'finans', 'raporlar']
    when p_alan in ('ana/expenses', 'ana/payments') then array['finans', 'raporlar']
    when p_alan in ('v5', 'mrn', 'watchId') then array['gumruk']
    when p_alan like 'trial.%' or p_alan like 'load%' then array['yukleme']
    else '{}'::text[]
  end
$$;

-- Bir listeye hangi ekranların yazma yetkisi kayıt girebilir. null: yazma yetkili her personel.
create function public.alan_yazanlar(p_alan text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_alan = 'ana/activity' then null
    when p_alan = 'ana/branches' then array['subeler']
    when p_alan = 'ana/orders' then array['siparisler', 'seferler']
    when p_alan = 'ana/trips' then array['seferler']
    when p_alan = 'ana/routeDetails' then array['seferler', 'siparisler']
    when p_alan = 'ana/vehicles' then array['filo']
    when p_alan = 'ana/drivers' then array['suruculer']
    when p_alan = 'ana/customers' then array['musteriler']
    when p_alan = 'ana/carriers' then array['tasiyicilar']
    when p_alan in ('ana/expenses', 'ana/payments') then array['finans']
    when p_alan in ('v5', 'mrn', 'watchId') then array['gumruk']
    when p_alan like 'trial.%' or p_alan like 'load%' then array['yukleme']
    else '{}'::text[]
  end
$$;

create function public.alan_okurum(p_alan text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.rol = 'yonetici' or (u.rol = 'personel' and
            (public.alan_okuyanlar(p_alan) is null or u.ekranlar && public.alan_okuyanlar(p_alan)))
       from public.uyeler u where u.kullanici_id = (select auth.uid()) and u.etkin),
    false)
$$;

create function public.alan_yazarim(p_alan text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.rol = 'yonetici' or (u.rol = 'personel' and u.yazar and
            (public.alan_yazanlar(p_alan) is null or u.ekranlar && public.alan_yazanlar(p_alan)))
       from public.uyeler u where u.kullanici_id = (select auth.uid()) and u.etkin),
    false) and public.firma_acik()
$$;

-- Giren kişinin firması, üyeliği ve hangi listeleri okuyup yazabildiği. Ekran buna göre açılır.
-- 'trial.*' deneme yükleme planlarının tamamını anlatır.
create function public.depo_durum() returns jsonb
language sql stable security definer set search_path = '' as $$
  with alanlar(alan, ornek) as (values
    ('ana', 'ana'), ('ana/branches', 'ana/branches'), ('ana/activity', 'ana/activity'), ('ana/orders', 'ana/orders'),
    ('ana/trips', 'ana/trips'), ('ana/routeDetails', 'ana/routeDetails'), ('ana/vehicles', 'ana/vehicles'),
    ('ana/drivers', 'ana/drivers'), ('ana/customers', 'ana/customers'), ('ana/carriers', 'ana/carriers'),
    ('ana/expenses', 'ana/expenses'), ('ana/payments', 'ana/payments'), ('v5', 'v5'), ('mrn', 'mrn'),
    ('watchId', 'watchId'), ('trial.*', 'trial.x'))
  select jsonb_build_object(
    'firma', jsonb_build_object('ad', f.ad, 'kod', f.kod, 'durum', f.durum, 'deneme_bitis', f.deneme_bitis, 'acik', public.firma_acik()),
    'uye', jsonb_build_object('ad_soyad', u.ad_soyad, 'kullanici_adi', u.kullanici_adi, 'rol', u.rol, 'ekranlar', u.ekranlar, 'yazar', u.yazar),
    'okunan', (select coalesce(jsonb_agg(a.alan), '[]'::jsonb) from alanlar a where public.alan_okurum(a.ornek)),
    'yazilan', (select coalesce(jsonb_agg(a.alan), '[]'::jsonb) from alanlar a where public.alan_yazarim(a.ornek)))
  from public.uyeler u join public.firmalar f on f.id = u.firma_id
  where u.kullanici_id = (select auth.uid()) and u.etkin
$$;

-- Giren kişinin görebildiği bütün kayıtlar: [{alan, kayit, veri, surum}].
create function public.depo_oku() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('alan', d.alan, 'kayit', d.kayit, 'veri', d.veri, 'surum', d.surum)
                            order by d.alan, d.kayit), '[]'::jsonb)
    from public.kayit_deposu d
   where d.firma_id = public.firmam() and public.alan_okurum(d.alan)
$$;

-- Değişiklikleri hep birlikte yazar: [{alan, kayit, surum, veri}]. veri null ise kayıt silinir.
-- surum: kaydın okunduğu andaki sürümü (yeni kayıtta 0). Arada başkası değiştirdiyse hiçbir şey
-- yazılmaz ve {"cakisma": [...]} döner. Sıra satırları ve işlem geçmişi son yazanı kabul eder.
create function public.depo_yaz(p_degisiklikler jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  d record;
  v_surum bigint;
  v_cakisma jsonb := '[]'::jsonb;
  v_sonuc jsonb := '[]'::jsonb;
begin
  if v_firma is null or not public.firma_acik() then raise exception 'yetki_yok'; end if;
  if jsonb_typeof(p_degisiklikler) is distinct from 'array' or jsonb_array_length(p_degisiklikler) > 5000
     or octet_length(p_degisiklikler::text) > 8000000 then
    raise exception 'gecersiz_kayit';
  end if;
  -- Aynı firmada aynı anda tek yazma: çakışma denetimi ile yazma arasına kimse giremez.
  perform pg_advisory_xact_lock(hashtextextended('depo:' || v_firma::text, 0));
  for d in
    select x->>'alan' as alan, x->>'kayit' as kayit, x->'veri' as veri, x->>'surum' as surum
      from jsonb_array_elements(p_degisiklikler) x
  loop
    if d.alan is null or d.kayit is null or d.surum is null or d.surum !~ '^[0-9]{1,15}$'
       or d.alan !~ '^[A-Za-z0-9_.-]{1,60}(/[A-Za-z0-9_.-]{1,60})?$' or length(d.kayit) not between 1 and 120 then
      raise exception 'gecersiz_kayit';
    end if;
    if not public.alan_yazarim(d.alan) then raise exception 'yetki_yok'; end if;
    if d.kayit = '#sira' or d.alan = 'ana/activity' then continue; end if;
    select k.surum into v_surum from public.kayit_deposu k
     where k.firma_id = v_firma and k.alan = d.alan and k.kayit = d.kayit;
    if coalesce(v_surum, 0) <> d.surum::bigint then
      v_cakisma := v_cakisma || jsonb_build_object('alan', d.alan, 'kayit', d.kayit);
    end if;
  end loop;
  if jsonb_array_length(v_cakisma) > 0 then return jsonb_build_object('cakisma', v_cakisma); end if;
  for d in
    select x->>'alan' as alan, x->>'kayit' as kayit, x->'veri' as veri
      from jsonb_array_elements(p_degisiklikler) x
  loop
    if d.veri is null or jsonb_typeof(d.veri) = 'null' then
      delete from public.kayit_deposu k where k.firma_id = v_firma and k.alan = d.alan and k.kayit = d.kayit;
      v_surum := 0;
    else
      insert into public.kayit_deposu as k (firma_id, alan, kayit, veri, degistiren)
      values (v_firma, d.alan, d.kayit, d.veri, (select auth.uid()))
      on conflict (firma_id, alan, kayit) do update
        set veri = excluded.veri, surum = k.surum + 1, degisti = now(), degistiren = excluded.degistiren
      returning k.surum into v_surum;
    end if;
    v_sonuc := v_sonuc || jsonb_build_object('alan', d.alan, 'kayit', d.kayit, 'surum', v_surum);
  end loop;
  return jsonb_build_object('surumler', v_sonuc);
end;
$$;

revoke all on function public.alan_okuyanlar(text), public.alan_yazanlar(text), public.alan_okurum(text),
  public.alan_yazarim(text), public.depo_oku(), public.depo_durum(), public.depo_yaz(jsonb) from public, anon;
grant execute on function public.alan_okurum(text), public.alan_yazarim(text), public.depo_oku(), public.depo_durum(), public.depo_yaz(jsonb) to authenticated;
