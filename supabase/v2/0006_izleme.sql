-- v2 · 0006 · Müşteri izleme bağlantısı (kayıt deposu üzerinden)
-- Sefer için uzun, rastgele kodlu bir bağlantı üretilir. Bağlantıyı bilen kişi giriş yapmadan yalnızca
-- seferin durumunu, güzergâhını, plakasını ve yüklerin teslim durumunu görür.
-- Fiyat, maliyet, müşteri adı, sürücü adı, telefon, mesaj ve belge verilmez.
-- 0005'ten sonra çalıştırılır. Kendiliğinden çalışmaz. Mevcut kayıtlara dokunmaz.

create table public.izleme_baglantilari (
  kod text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sefer text not null check (length(sefer) between 1 and 120),
  -- Boşsa seferin bütün yükleri; doluysa yalnızca bu sipariş (parsiyelde müşteri başkasının yükünü görmesin).
  siparis text check (siparis is null or length(siparis) between 1 and 120),
  olusturan uuid default auth.uid(),
  olusturuldu timestamptz not null default now(),
  son_gecerlilik timestamptz not null,
  iptal boolean not null default false
);
create index izleme_baglantilari_sefer on public.izleme_baglantilari (firma_id, sefer);

alter table public.izleme_baglantilari enable row level security;
revoke all on public.izleme_baglantilari from public, anon, authenticated;

-- Seferlerde kayıt girebilen üye bağlantı üretir. p_gun: kaç gün geçerli (1–90).
create function public.izleme_olustur(p_sefer text, p_siparis text default null, p_gun integer default 30) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_sefer jsonb;
  v_kod text;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.alan_yazarim('ana/trips') then raise exception 'yetki_yok'; end if;
  if p_gun is null or p_gun not between 1 and 90 then raise exception 'gecersiz_kayit'; end if;
  select d.veri into v_sefer from public.kayit_deposu d
   where d.firma_id = v_firma and d.alan = 'ana/trips' and d.kayit = p_sefer and d.kayit <> '#sira';
  if v_sefer is null then raise exception 'gecersiz_kayit'; end if;
  if p_siparis is not null and not coalesce(v_sefer->'orderIds', '[]'::jsonb) ? p_siparis then raise exception 'gecersiz_kayit'; end if;
  insert into public.izleme_baglantilari (firma_id, sefer, siparis, olusturan, son_gecerlilik)
    values (v_firma, p_sefer, p_siparis, (select auth.uid()), now() + make_interval(days => p_gun))
    returning kod into v_kod;
  return v_kod;
end $$;

-- Bir seferin geçerli bağlantılarını kapatır; kapatılan sayıyı döndürür.
create function public.izleme_iptal(p_sefer text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_sayi integer;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.alan_yazarim('ana/trips') then raise exception 'yetki_yok'; end if;
  update public.izleme_baglantilari t set iptal = true where t.firma_id = v_firma and t.sefer = p_sefer and not t.iptal;
  get diagnostics v_sayi = row_count;
  return v_sayi;
end $$;

-- Giriş gerektirmez. Geçersiz, süresi dolmuş ya da iptal edilmiş kodda boş (null) döner;
-- nedenini söylemez ki kod denemesiyle bilgi sızmasın. Yalnızca aşağıda adı geçen alanlar verilir.
create function public.izleme_bilgisi(p_kod text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
      'firma', f.ad, 'sefer_no', s.veri->>'code', 'durum', s.veri->>'status', 'tarih', s.veri->>'date',
      'cikis', s.veri->>'origin', 'varis', s.veri->>'destination',
      'plaka', (select a.veri->>'plate' from public.kayit_deposu a
                 where a.firma_id = t.firma_id and a.alan = 'ana/vehicles' and a.kayit = s.veri->>'vehicleId'),
      'guncellendi', s.degisti, 'gecerlilik', t.son_gecerlilik,
      'yukler', (select coalesce(jsonb_agg(jsonb_build_object(
                    'no', o.veri->>'code', 'cikis', o.veri->>'origin', 'varis', o.veri->>'destination',
                    'teslim', o.veri->>'delivery') order by x.sira), '[]'::jsonb)
                   from jsonb_array_elements_text(coalesce(s.veri->'orderIds', '[]'::jsonb)) with ordinality x(id, sira)
                   join public.kayit_deposu o on o.firma_id = t.firma_id and o.alan = 'ana/orders' and o.kayit = x.id
                  where t.siparis is null or x.id = t.siparis))
    from public.izleme_baglantilari t
    join public.kayit_deposu s on s.firma_id = t.firma_id and s.alan = 'ana/trips' and s.kayit = t.sefer
    join public.firmalar f on f.id = t.firma_id
   where t.kod = p_kod and length(p_kod) = 64 and not t.iptal and t.son_gecerlilik > now()
     and f.durum <> 'durduruldu'
$$;

revoke all on function public.izleme_olustur(text, text, integer) from public, anon;
revoke all on function public.izleme_iptal(text) from public, anon;
revoke all on function public.izleme_bilgisi(text) from public;
grant execute on function public.izleme_olustur(text, text, integer), public.izleme_iptal(text) to authenticated;
grant execute on function public.izleme_bilgisi(text) to anon, authenticated;
