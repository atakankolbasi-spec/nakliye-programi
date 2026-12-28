-- Belgeler (Ladelist ve CMR) için ek bilgiler.
-- 1) Firma: belge başlığında yazılacak adres ve telefon. Yalnızca yönetici değiştirir.
-- 2) Yük: gönderici adresi, alıcı adresi, ambalaj türü.
-- 3) CMR numarası: her yüke firmaya özel, değişmeyen bir sıra numarası verilir (CMR-0001, CMR-0002…).
--    Mevcut yükler de sırayla numaralanır.
-- Mevcut kayıtlar silinmez ve değişmez; yalnızca yeni sütunlar eklenir.
-- Bu dosya bir kez çalıştırılır.

alter table public.firmalar
  add column adres text not null default '' check (length(adres) <= 200),
  add column telefon text not null default '' check (length(telefon) <= 40);
-- Güncelleme kuralı 0001'deki ile aynıdır: yalnızca kendi firmasının yöneticisi.
grant update (adres, telefon) on public.firmalar to authenticated;

alter table public.sefer_yukleri
  add column gonderici_adres text not null default '' check (length(gonderici_adres) <= 200),
  add column alici_adres text not null default '' check (length(alici_adres) <= 200),
  add column ambalaj text not null default '' check (length(ambalaj) <= 40),
  add column cmr_sira integer;
alter table public.sefer_sayaclari add column cmr_son integer not null default 0;

-- Mevcut yüklere numara ver: firma içinde sefer numarası, sonra yük sırasına göre.
update public.sefer_yukleri y set cmr_sira = n.sira
  from (select y2.id, row_number() over (partition by y2.firma_id order by s.sira, y2.sira, y2.id) as sira
          from public.sefer_yukleri y2 join public.seferler s on s.id = y2.sefer_id) n
  where n.id = y.id;
update public.sefer_sayaclari c set cmr_son = coalesce((select max(y.cmr_sira) from public.sefer_yukleri y where y.firma_id = c.firma_id), 0);
alter table public.sefer_yukleri alter column cmr_sira set not null;
alter table public.sefer_yukleri add constraint sefer_yukleri_cmr_tek unique (firma_id, cmr_sira);
alter table public.sefer_yukleri add constraint sefer_yukleri_cmr_arti check (cmr_sira > 0);

-- sefer_kaydet: yeni alanları yazar ve yeni yüke CMR numarası verir. Yetkiler aynen kalır.
create or replace function public.sefer_kaydet(p_id uuid, p_sefer jsonb, p_yukler jsonb) returns uuid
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
  v_cmr integer;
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
      -- Yeni yüke firmanın sıradaki CMR numarası verilir; sonradan değişmez.
      update public.sefer_sayaclari set cmr_son = cmr_son + 1 where firma_id = v_firma returning cmr_son into v_cmr;
      if v_cmr is null then raise exception 'gecersiz_kayit'; end if;
      insert into public.sefer_yukleri (firma_id, sefer_id, sira, cmr_sira, musteri_id, yukleme_yeri, yukleme_tarihi, teslim_yeri, teslim_tarihi)
        values (v_firma, v_id, v_n, v_cmr, (v_yuk ->> 'musteri_id')::uuid, btrim(v_yuk ->> 'yukleme_yeri'), (v_yuk ->> 'yukleme_tarihi')::date,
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
      mal_cinsi = coalesce(btrim(v_yuk ->> 'mal_cinsi'), ''),
      gonderici_adres = coalesce(btrim(v_yuk ->> 'gonderici_adres'), ''),
      alici_adres = coalesce(btrim(v_yuk ->> 'alici_adres'), ''),
      ambalaj = coalesce(btrim(v_yuk ->> 'ambalaj'), '')
    where id = v_yuk_id and sefer_id = v_id;
    -- Kimliği gelen yük bu seferin değilse (başka seferin ya da başka firmanın) kayıt geçersizdir.
    if not found then raise exception 'gecersiz_kayit'; end if;
    v_kalan := v_kalan || v_yuk_id;
  end loop;
  delete from public.sefer_yukleri where sefer_id = v_id and id <> all (v_kalan);
  return v_id;
end $$;
