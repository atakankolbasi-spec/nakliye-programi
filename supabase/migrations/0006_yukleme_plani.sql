-- Yükleme planı: yüklerin boşaltma sırası.
-- 1) Yük: boşaltma sırası (1 ilk iner). Boş bırakılabilir; sıra hiç kaydedilmediyse program kendi sırasını kullanır.
-- 2) sefer_bosaltma_sirala: bir seferin yüklerinin boşaltma sırasını kaydeder. Yalnızca yazma yetkisi olan, kendi firmasının seferinde.
-- Mevcut kayıtlar silinmez ve değişmez; yalnızca yeni (boş) bir sütun eklenir.
-- Bu dosya bir kez çalıştırılır.

alter table public.sefer_yukleri
  add column bosaltma_sira integer check (bosaltma_sira is null or bosaltma_sira between 1 and 40);

-- p_yukler: ilk inecekten son inecek yüke doğru, seferin BÜTÜN yüklerinin kimlikleri (her biri bir kez).
create function public.sefer_bosaltma_sirala(p_sefer_id uuid, p_yukler uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
  v_adet integer;
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yazabilirim() then raise exception 'yetki_yok'; end if;
  if p_sefer_id is null or not exists (select 1 from public.seferler s where s.id = p_sefer_id and s.firma_id = v_firma for update) then
    raise exception 'yetki_yok';
  end if;
  -- Silinmiş seferin planı değiştirilemez; önce geri alınır.
  if exists (select 1 from public.seferler s where s.id = p_sefer_id and s.silindi_at is not null) then raise exception 'gecersiz_kayit'; end if;
  select count(*) into v_adet from public.sefer_yukleri y where y.sefer_id = p_sefer_id;
  -- Liste seferin yükleriyle birebir aynı olmalı: eksik, fazla, yinelenen ya da başka seferin yükü kabul edilmez.
  if p_yukler is null or array_ndims(p_yukler) is distinct from 1 or coalesce(array_length(p_yukler, 1), 0) <> v_adet
    or (select count(distinct k) from unnest(p_yukler) k) <> v_adet
    or (select count(*) from public.sefer_yukleri y where y.sefer_id = p_sefer_id and y.id = any (p_yukler)) <> v_adet then
    raise exception 'gecersiz_kayit';
  end if;
  update public.sefer_yukleri y set bosaltma_sira = k.sira::integer
    from unnest(p_yukler) with ordinality as k(id, sira)
    where y.id = k.id and y.sefer_id = p_sefer_id;
end $$;
revoke all on function public.sefer_bosaltma_sirala(uuid, uuid[]) from public, anon;
grant execute on function public.sefer_bosaltma_sirala(uuid, uuid[]) to authenticated;
