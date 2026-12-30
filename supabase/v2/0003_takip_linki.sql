-- v2 · 0003 · Müşteri takip linki
-- Sefer için uzun, rastgele kodlu bir link üretilir. Linki bilen kişi giriş yapmadan yalnızca
-- seferin durumunu ve güzergâhını görür; fiyat, maliyet, müşteri adı, sürücü adı ve telefon verilmez.

create table public.takip_linkleri (
  kod text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sefer_id uuid not null,
  -- Boşsa seferin bütün yükleri; doluysa yalnızca bu sipariş (parsiyelde müşteri başkasının yükünü görmesin).
  siparis_id uuid,
  olusturan uuid default auth.uid(),
  olusturuldu timestamptz not null default now(),
  son_gecerlilik timestamptz not null default (now() + interval '30 days'),
  iptal boolean not null default false,
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id),
  foreign key (firma_id, siparis_id) references public.siparisler (firma_id, id)
);
create index takip_linkleri_sefer on public.takip_linkleri (sefer_id);

alter table public.takip_linkleri enable row level security;
revoke all on public.takip_linkleri from public, anon, authenticated;
grant select on public.takip_linkleri to authenticated;
create policy oku on public.takip_linkleri for select to authenticated
  using (firma_id = (select public.firmam()) and (select public.gorebilirim('seferler')));

-- Seferde kayıt girebilen üye link üretir. p_gun: kaç gün geçerli (1–90).
create function public.takip_linki_olustur(p_sefer uuid, p_siparis uuid default null, p_gun integer default 30) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_kod text;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yazabilirim('seferler') then raise exception 'yetki_yok'; end if;
  if p_gun is null or p_gun not between 1 and 90 then raise exception 'gecersiz_kayit'; end if;
  if not exists (select 1 from public.seferler s where s.id = p_sefer and s.firma_id = v_firma and not s.arsiv and public.subem(s.sube_id)) then
    raise exception 'yetki_yok';
  end if;
  if p_siparis is not null and not exists (
       select 1 from public.sefer_siparisleri b where b.sefer_id = p_sefer and b.siparis_id = p_siparis) then
    raise exception 'gecersiz_kayit';
  end if;
  insert into public.takip_linkleri (firma_id, sefer_id, siparis_id, olusturan, son_gecerlilik)
    values (v_firma, p_sefer, p_siparis, (select auth.uid()), now() + make_interval(days => p_gun))
    returning kod into v_kod;
  return v_kod;
end $$;

create function public.takip_linki_iptal(p_kod text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yazabilirim('seferler') then raise exception 'yetki_yok'; end if;
  update public.takip_linkleri t set iptal = true where t.kod = p_kod and t.firma_id = v_firma;
  if not found then raise exception 'gecersiz_kayit'; end if;
end $$;

-- Giriş gerektirmez. Geçersiz, süresi dolmuş ya da iptal edilmiş kodda boş (null) döner;
-- nedenini söylemez ki kod denemesiyle bilgi sızmasın.
create function public.takip_bilgisi(p_kod text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
      'firma', f.ad, 'sefer_no', s.no, 'durum', s.durum, 'cikis_tarihi', s.cikis_tarihi,
      'plaka', (select a.plaka from public.araclar a where a.id = s.arac_id),
      'guncellendi', s.guncellendi,
      'yukler', (select coalesce(jsonb_agg(jsonb_build_object(
                    'no', p.no, 'cikis', p.cikis, 'varis', p.varis, 'teslim_tarihi', p.teslim_tarihi, 'durum', p.durum)
                    order by b.bosaltma_sira), '[]')
                   from public.sefer_siparisleri b join public.siparisler p on p.id = b.siparis_id
                  where b.sefer_id = s.id and (t.siparis_id is null or p.id = t.siparis_id)))
    from public.takip_linkleri t
    join public.seferler s on s.id = t.sefer_id
    join public.firmalar f on f.id = t.firma_id
   where t.kod = p_kod and length(p_kod) = 64 and not t.iptal and t.son_gecerlilik > now()
     and not s.arsiv and f.durum <> 'durduruldu'
$$;

revoke all on function public.takip_linki_olustur(uuid, uuid, integer) from public, anon;
revoke all on function public.takip_linki_iptal(text) from public, anon;
revoke all on function public.takip_bilgisi(text) from public;
grant execute on function public.takip_bilgisi(text) to anon, authenticated;
