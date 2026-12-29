-- v2 · 0004 · Müşteri girişi ve teslim kanıtı
-- Müşteri girişi: firmanın müşterisi kendi hesabıyla girer; yalnızca kendi siparişlerini, durumlarını ve
-- borcunu görür, yeni sipariş talebi gönderir. Tablolara doğrudan erişemez; her şey aşağıdaki işlevlerden geçer.
-- Teslim kanıtı: sürücü teslimde teslim alanın adını, fotoğraf ve imza dosyalarının yolunu kaydeder.

-- Yeni rol. Aynı dosyada enum değeri olarak kullanılamadığı için karşılaştırmalar metin üzerinden yapılır.
alter type public.uye_rolu add value if not exists 'musteri';

alter table public.uyeler add column musteri_id uuid;
alter table public.uyeler add foreign key (firma_id, musteri_id) references public.musteriler (firma_id, id);
alter table public.uyeler add constraint uyeler_musteri_rol check (musteri_id is null or rol::text = 'musteri');

-- Rolü müşteriden başka bir şeye çevrilen üyenin kart bağı kendiliğinden kalkar.
create function public.uye_musteri_bagi() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.rol::text <> 'musteri' then new.musteri_id := null; end if;
  return new;
end $$;
create trigger uye_musteri_bagi before update on public.uyeler for each row execute function public.uye_musteri_bagi();

-- Yönetici, müşteri hesabını bir müşteri kartına bağlar (bir karta birden çok hesap bağlanabilir).
create function public.musteri_bagla(p_kullanici uuid, p_musteri uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid := public.firmam();
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_firma is null or not public.yoneticiyim() then raise exception 'yetki_yok'; end if;
  update public.uyeler u set musteri_id = p_musteri
    where u.kullanici_id = p_kullanici and u.firma_id = v_firma and u.rol::text = 'musteri'
      and (p_musteri is null or exists (select 1 from public.musteriler m where m.id = p_musteri and m.firma_id = v_firma and not m.arsiv));
  if not found then raise exception 'gecersiz_kayit'; end if;
end $$;

-- Giriş yapan müşterinin kartı; müşteri değilse, hesabı kapalıysa ya da kart bağlı değilse boş.
create function public.musterim() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.musteri_id from public.uyeler u
   where u.kullanici_id = (select auth.uid()) and u.etkin and u.rol::text = 'musteri'
$$;

create table public.teslim_kanitlari (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  sefer_id uuid not null,
  siparis_id uuid not null unique,
  teslim_alan text not null check (length(btrim(teslim_alan)) between 2 and 120),
  notlar text not null default '' check (length(notlar) <= 1000),
  -- Dosyaların kendisi dosya deposunda durur; burada yalnızca yolları tutulur. Yol firma kimliğiyle başlar.
  fotograflar text[] not null default '{}' check (cardinality(fotograflar) <= 10),
  imza text,
  olusturan uuid default auth.uid(),
  olusturuldu timestamptz not null default now(),
  foreign key (firma_id, sefer_id) references public.seferler (firma_id, id),
  foreign key (firma_id, siparis_id) references public.siparisler (firma_id, id)
);
create index teslim_kanitlari_sefer on public.teslim_kanitlari (sefer_id);
alter table public.teslim_kanitlari enable row level security;
revoke all on public.teslim_kanitlari from public, anon, authenticated;
grant select on public.teslim_kanitlari to authenticated;
create policy oku on public.teslim_kanitlari for select to authenticated
  using (firma_id = (select public.firmam()) and (select public.gorebilirim('seferler', 'siparisler')));

create function public.dosya_yolu_gecerli(p_firma uuid, p_yol text) returns boolean
language sql immutable set search_path = '' as $$
  select p_yol ~ ('^' || p_firma::text || '/[A-Za-z0-9_-]{1,60}(/[A-Za-z0-9_-]{1,60}){0,3}\.(jpg|jpeg|png|webp)$')
$$;

-- Sürücü kendi seferindeki bir yükün teslimini kaydeder. Sipariş "teslim" olur; seferin bütün yükleri
-- teslim edildiyse sefer de "teslim" olur.
create function public.surucu_teslim_kaydet(
  p_sefer uuid, p_siparis uuid, p_teslim_alan text, p_notlar text default '', p_fotograflar text[] default '{}', p_imza text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid;
  v_durum text;
  v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  select s.firma_id, s.durum into v_firma, v_durum from public.seferler s join public.uyeler u on u.surucu_id = s.surucu_id
   where s.id = p_sefer and u.kullanici_id = (select auth.uid()) and u.etkin and u.rol = 'surucu'
     and s.firma_id = u.firma_id and not s.arsiv for update of s;
  if not found or not public.firma_acik() then raise exception 'yetki_yok'; end if;
  if v_durum not in ('yuklendi', 'yolda')
     or not exists (select 1 from public.sefer_siparisleri b where b.sefer_id = p_sefer and b.siparis_id = p_siparis)
     or p_teslim_alan is null or length(btrim(p_teslim_alan)) not between 2 and 120
     or length(coalesce(p_notlar, '')) > 1000
     or coalesce(cardinality(p_fotograflar), 0) > 10
     or exists (select 1 from unnest(coalesce(p_fotograflar, '{}')) f(yol) where not coalesce(public.dosya_yolu_gecerli(v_firma, f.yol), false))
     or (p_imza is not null and not public.dosya_yolu_gecerli(v_firma, p_imza)) then
    raise exception 'gecersiz_kayit';
  end if;
  insert into public.teslim_kanitlari (firma_id, sefer_id, siparis_id, teslim_alan, notlar, fotograflar, imza, olusturan)
    values (v_firma, p_sefer, p_siparis, btrim(p_teslim_alan), coalesce(p_notlar, ''), coalesce(p_fotograflar, '{}'), p_imza, (select auth.uid()))
    returning id into v_id;
  update public.siparisler set durum = 'teslim' where id = p_siparis and firma_id = v_firma;
  if not exists (select 1 from public.sefer_siparisleri b join public.siparisler p on p.id = b.siparis_id
                  where b.sefer_id = p_sefer and p.durum not in ('teslim', 'iptal')) then
    update public.seferler set durum = 'teslim' where id = p_sefer;
  end if;
  return v_id;
exception when unique_violation then raise exception 'zaten_var';
end $$;

-- Müşterinin kendi siparişleri. Maliyet, başka müşterinin yükü, sürücü adı ve telefonu verilmez.
create function public.musteri_siparislerim() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'no', p.no, 'tarih', p.tarih, 'cikis', p.cikis, 'varis', p.varis, 'durum', p.durum,
      'talep', coalesce((p.ek ->> 'talep')::boolean, false),
      'kg', p.kg, 'palet', p.palet, 'teslim_tarihi', p.teslim_tarihi, 'vade', p.vade,
      'tutar', p.tutar, 'para_birimi', p.para_birimi,
      'sefer', (select jsonb_build_object('durum', s.durum, 'plaka', (select a.plaka from public.araclar a where a.id = s.arac_id))
                  from public.sefer_siparisleri b join public.seferler s on s.id = b.sefer_id
                 where b.siparis_id = p.id and not s.arsiv),
      'teslim', (select jsonb_build_object('teslim_alan', k.teslim_alan, 'zaman', k.olusturuldu,
                                           'fotograf', cardinality(k.fotograflar), 'imza', k.imza is not null)
                   from public.teslim_kanitlari k where k.siparis_id = p.id))
      order by p.tarih desc, p.no desc), '[]')
    from public.siparisler p
   where p.musteri_id = (select public.musterim()) and p.firma_id = (select public.firmam()) and not p.arsiv
$$;

-- Müşterinin borcu, para birimine göre: sipariş toplamı, ödenen, kalan ve vadesi geçmiş siparişlerin toplamı.
create function public.musteri_ozetim() returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (
    select p.para_birimi, sum(p.tutar) as toplam, sum(p.tutar) filter (where p.vade < public.bugun()) as vadeli
      from public.siparisler p
     where p.musteri_id = (select public.musterim()) and p.firma_id = (select public.firmam()) and not p.arsiv and p.durum <> 'iptal'
     group by p.para_birimi),
  o as (
    select t.para_birimi, sum(t.tutar) as odenen from public.odemeler t
     where t.musteri_id = (select public.musterim()) and t.firma_id = (select public.firmam()) and not t.arsiv and t.yon = 'tahsilat'
     group by t.para_birimi)
  select coalesce(jsonb_agg(jsonb_build_object(
      'para_birimi', coalesce(s.para_birimi, o.para_birimi), 'siparis_toplami', coalesce(s.toplam, 0), 'odenen', coalesce(o.odenen, 0),
      'bakiye', coalesce(s.toplam, 0) - coalesce(o.odenen, 0),
      'vadesi_gecen', greatest(0, least(coalesce(s.vadeli, 0) - coalesce(o.odenen, 0), coalesce(s.toplam, 0) - coalesce(o.odenen, 0))))
      order by coalesce(s.para_birimi, o.para_birimi)), '[]')
    from s full join o on o.para_birimi = s.para_birimi
$$;

-- Müşteri yeni sipariş talebi gönderir: fiyatsız, "bekliyor" durumunda ve talep işaretiyle açılır; firma onaylayıp fiyatlar.
-- Aynı anda en çok 20 açık talep olabilir.
create function public.musteri_talep(
  p_cikis text, p_varis text, p_tarih date, p_kg numeric default 0, p_palet integer default 0, p_notlar text default ''
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_musteri uuid := public.musterim();
  v_firma uuid := public.firmam();
  v_no integer;
begin
  if (select auth.uid()) is null then raise exception 'giris_gerekli'; end if;
  if v_musteri is null or v_firma is null or not public.firma_acik() then raise exception 'yetki_yok'; end if;
  if p_cikis is null or p_varis is null or length(btrim(p_cikis)) not between 2 and 120 or length(btrim(p_varis)) not between 2 and 120
     or p_tarih is null or p_tarih < public.bugun() or p_tarih > public.bugun() + 365
     or coalesce(p_kg, 0) not between 0 and 100000 or coalesce(p_palet, 0) not between 0 and 200 or length(coalesce(p_notlar, '')) > 2000 then
    raise exception 'gecersiz_kayit';
  end if;
  if (select count(*) from public.siparisler p where p.musteri_id = v_musteri and p.firma_id = v_firma and not p.arsiv
         and p.durum = 'bekliyor' and coalesce((p.ek ->> 'talep')::boolean, false)) >= 20 then
    raise exception 'cok_fazla';
  end if;
  insert into public.siparisler (firma_id, musteri_id, cikis, varis, tarih, kg, palet, notlar, ek)
    values (v_firma, v_musteri, btrim(p_cikis), btrim(p_varis), p_tarih, coalesce(p_kg, 0), coalesce(p_palet, 0), coalesce(p_notlar, ''), '{"talep": true}')
    returning no into v_no;
  return v_no;
end $$;

revoke all on function public.musteri_bagla(uuid, uuid) from public, anon;
revoke all on function public.musterim() from public, anon;
revoke all on function public.dosya_yolu_gecerli(uuid, text) from public, anon;
revoke all on function public.surucu_teslim_kaydet(uuid, uuid, text, text, text[], text) from public, anon;
revoke all on function public.musteri_siparislerim() from public, anon;
revoke all on function public.musteri_ozetim() from public, anon;
revoke all on function public.musteri_talep(text, text, date, numeric, integer, text) from public, anon;
