-- v2 · 0007 · Otomatik T1/T2 takibi ve telefon bildirimi çok firmalı yapıya bağlanır
-- Sorguyu yapan ve bildirimi gönderen mevcut arka plan düzeni (nt_watch, nt_changes, nt_devices …) aynen kullanılır.
-- Burada yalnızca bağlantı kurulur:
--  · Firmanın gümrük kayıtları değiştikçe takip listesi sunucuda kendiliğinden güncellenir (istemciye güvenilmez).
--  · Firmanın gümrük ekranını görebilen etkin üyeleri takip kayıtlarını okur ve bildirim alır; başka firma görmez.
--  · Durdurulan ya da süresi biten firmanın belgeleri sorgulanmaz.
-- 0006'dan sonra çalıştırılır. Kendiliğinden çalışmaz. Mevcut kayıtları silmez.

-- Her kullanıcının "okudum" işareti.
create table public.takip_okundu (
  kullanici_id uuid primary key references auth.users (id) on delete cascade,
  son bigint not null default 0
);
alter table public.takip_okundu enable row level security;
revoke all on public.takip_okundu from public, anon, authenticated;

-- ── Üyelik bağı ──────────────────────────────────────────────────────────────
-- Gümrük ekranını görebilen etkin üye takip kayıtlarını okur. Yetkisi kalkınca bağ kapanır.
create function public.takip_uye_bagla() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.firma_id is distinct from new.firma_id) then
    delete from public.nt_delivery q using public.nt_devices d where q.device = d.id and d.person = old.kullanici_id;
    delete from public.nt_devices where person = old.kullanici_id;
    delete from public.nt_members where person = old.kullanici_id and company = old.firma_id;
    if tg_op = 'DELETE' then return old; end if;
  end if;
  insert into public.nt_members (company, branch, person, can_edit, active)
  values (new.firma_id, null, new.kullanici_id, false,
          new.etkin and (new.rol = 'yonetici' or (new.rol = 'personel' and 'gumruk' = any (new.ekranlar))))
  on conflict (company, branch, person) do update set active = excluded.active, can_edit = false;
  return new;
end $$;
revoke all on function public.takip_uye_bagla() from public, anon, authenticated;
create trigger takip_uye_bagla after insert or update or delete on public.uyeler
  for each row execute function public.takip_uye_bagla();

-- Mevcut üyeler.
insert into public.nt_members (company, branch, person, can_edit, active)
select u.firma_id, null, u.kullanici_id, false,
       u.etkin and (u.rol = 'yonetici' or (u.rol = 'personel' and 'gumruk' = any (u.ekranlar)))
  from public.uyeler u
on conflict (company, branch, person) do update set active = excluded.active, can_edit = false;

-- ── Takip listesi ────────────────────────────────────────────────────────────
-- Bir JSON değeri "dolu" mu (program tarafındaki doğru/yanlış anlayışıyla aynı).
create function public.takip_dolu(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and p not in ('null'::jsonb, 'false'::jsonb, '""'::jsonb, '0'::jsonb)
$$;

-- Firmanın gümrük kayıtlarından takip listesini yeniden kurar. Açık belge: arşivlenmemiş, teslim kanıtı
-- girilmemiş, otomatik takibi kapatılmamış T1/T2. Sınır planındaki (v5) belge de listeye girer.
create function public.takip_esitle(p_firma uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_liste jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('mrn', y.mrn, 'tur', y.tur, 'acik', y.acik)), '[]'::jsonb) into v_liste from (
    select distinct on (x.mrn) x.mrn, x.tur, x.acik from (
      select r->>'number' as mrn, r->>'kind' as tur, 1 as oncelik,
             not public.takip_dolu(r->'archived') and not public.takip_dolu(r->'proof')
               and (r->'auto') is distinct from 'false'::jsonb as acik
        from (select jsonb_array_elements(d.veri) as r from public.kayit_deposu d
               where d.firma_id = p_firma and d.alan = 'mrn' and d.kayit = '#tum' and jsonb_typeof(d.veri) = 'array'
              union all
              select d.veri from public.kayit_deposu d
               where d.firma_id = p_firma and d.alan = 'mrn' and d.kayit not like '#%') k(r)
       where jsonb_typeof(r) = 'object' and not public.takip_dolu(r->'example')
      union all
      select upper(regexp_replace(s->>'mrn', '\s', '', 'g')), s->>'doc', 2, true
        from public.kayit_deposu d,
             jsonb_array_elements(case when jsonb_typeof(d.veri->'rows') = 'array' then d.veri->'rows' else '[]'::jsonb end) s
       where d.firma_id = p_firma and d.alan = 'v5' and d.kayit = '#tum' and s->>'type' = 'border'
    ) x
    where x.mrn ~ '^[0-9]{2}[A-Z]{2}[A-Z0-9]{14}$' and x.tur in ('T1', 'T2')
    order by x.mrn, x.oncelik
    limit 2000) y;

  insert into public.nt_watch (company, branch, kind, mrn)
  select p_firma, p_firma, g.tur, g.mrn from jsonb_to_recordset(v_liste) g(mrn text, tur text, acik boolean) where g.acik
  on conflict (company, mrn) do nothing;
  -- Listede olmayan ya da kapatılan belgenin takibi durur; yeniden açılan devam eder.
  update public.nt_watch w set active = h.acik
    from (select w2.id, coalesce(g.acik, false) as acik
            from public.nt_watch w2 left join jsonb_to_recordset(v_liste) g(mrn text, tur text, acik boolean) on g.mrn = w2.mrn
           where w2.company = p_firma) h
   where w.id = h.id and w.active is distinct from h.acik;
end $$;
revoke all on function public.takip_esitle(uuid) from public, anon, authenticated;
revoke all on function public.takip_dolu(jsonb) from public, anon, authenticated;

create function public.takip_depo_degisti() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.takip_esitle(coalesce(new.firma_id, old.firma_id));
  return null;
end $$;
revoke all on function public.takip_depo_degisti() from public, anon, authenticated;
create trigger takip_depo_yazildi after insert or update on public.kayit_deposu
  for each row when (new.alan in ('mrn', 'v5')) execute function public.takip_depo_degisti();
create trigger takip_depo_silindi after delete on public.kayit_deposu
  for each row when (old.alan in ('mrn', 'v5')) execute function public.takip_depo_degisti();

-- Silinen firmanın belgeleri sorgulanmaz.
create function public.takip_firma_silindi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.nt_watch set active = false where company = old.id and active;
  return old;
end $$;
revoke all on function public.takip_firma_silindi() from public, anon, authenticated;
create trigger takip_firma_silindi after delete on public.firmalar
  for each row execute function public.takip_firma_silindi();

-- Mevcut firmaların listesi.
select public.takip_esitle(f.id) from public.firmalar f;

-- ── Durdurulan firmanın belgesi sorgulanmaz ─────────────────────────────────
create or replace function public.nt_pick() returns setof public.nt_watch
language sql security invoker set search_path = '' as $$
  update public.nt_watch set lease = gen_random_uuid(), due = now() + interval '4 minutes'
   where id in (select w.id from public.nt_watch w
                 where w.active and w.due <= now()
                   and not exists (select 1 from public.firmalar f where f.id = w.company
                                      and not (f.durum = 'etkin' or (f.durum = 'deneme' and f.deneme_bitis >= public.bugun())))
                 order by w.due limit 4 for update skip locked)
  returning *
$$;
revoke execute on function public.nt_pick() from public, anon, authenticated;
grant execute on function public.nt_pick() to service_role;

-- ── Ekranın sorduğu durum ────────────────────────────────────────────────────
-- Arka plan takibinin son başarılı çalışması, kullanıcının okudum işareti, bildirim için herkese açık anahtar
-- ve firmanın takip kimliği. p_okundu verilirse okudum işareti ilerletilir (geri alınmaz).
create function public.takip_durum(p_okundu bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_son bigint;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.alan_okurum('mrn') then raise exception 'yetki_yok'; end if;
  if p_okundu is not null then
    if p_okundu < 0 then raise exception 'gecersiz_kayit'; end if;
    insert into public.takip_okundu as t (kullanici_id, son) values ((select auth.uid()), p_okundu)
    on conflict (kullanici_id) do update set son = greatest(t.son, excluded.son);
  end if;
  select son into v_son from public.takip_okundu where kullanici_id = (select auth.uid());
  return jsonb_build_object(
    'firma', v_firma, 'okundu', coalesce(v_son, 0), 'duzenler', public.alan_yazarim('mrn'),
    'son_basari', (select max(last_success) from public.nt_space),
    'anahtar', (select push_key from public.nt_space where push_key is not null limit 1));
end $$;
revoke all on function public.takip_durum(bigint) from public, anon;
grant execute on function public.takip_durum(bigint) to authenticated;
