-- v2 · 0009 · Kim ne yapıyor: işlem günlüğü ve program sahibi izleme ekranı
-- Kapsam:
--  · Firmaların kayıt ekleme, değiştirme ve silme işlemleri günlüğe düşer: firma, kullanıcı, bölüm, zaman.
--  · Kayıtların içeriği günlüğe YAZILMAZ; yalnızca hangi bölümde ne tür işlem yapıldığı tutulur.
--  · Günlüğü ve kullanıcıların son giriş zamanını yalnızca program sahibi görür.
--  · Günlük yazılamazsa firmanın kaydı yine de kaydedilir; mevcut işleyiş etkilenmez.
--  · 120 günden eski günlük satırları kendiliğinden silinir.
-- 0001–0008'den sonra çalıştırılır. Kendiliğinden çalışmaz.

create table public.hareket_gunlugu (
  id bigint generated always as identity primary key,
  firma_id uuid not null references public.firmalar (id) on delete cascade,
  kullanici_id uuid,
  alan text not null,
  islem text not null check (islem in ('ekle', 'guncelle', 'sil')),
  t timestamptz not null default now()
);
create index hareket_gunlugu_t on public.hareket_gunlugu (t desc);
create index hareket_gunlugu_firma on public.hareket_gunlugu (firma_id, t desc);
create index hareket_gunlugu_kullanici on public.hareket_gunlugu (kullanici_id, t desc);
alter table public.hareket_gunlugu enable row level security;
revoke all on public.hareket_gunlugu from public, anon, authenticated;

-- Kayıt deposundaki her gerçek değişikliği günlüğe yazar. Sıra satırları, toplu satırlar ve firmanın
-- kendi işlem geçmişi sayılmaz. Hata olursa sessizce geçer: firmanın kaydı engellenmez.
create function public.hareket_yaz() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_firma uuid; v_alan text; v_kayit text; v_islem text;
begin
  if tg_op = 'DELETE' then v_firma := old.firma_id; v_alan := old.alan; v_kayit := old.kayit; v_islem := 'sil';
  else v_firma := new.firma_id; v_alan := new.alan; v_kayit := new.kayit;
    v_islem := case when tg_op = 'INSERT' then 'ekle' else 'guncelle' end;
  end if;
  if v_alan = 'ana/activity' or v_kayit like '#%' then return null; end if;
  if tg_op = 'UPDATE' and new.veri = old.veri then return null; end if;
  begin
    insert into public.hareket_gunlugu (firma_id, kullanici_id, alan, islem)
      values (v_firma, (select auth.uid()), v_alan, v_islem);
    if random() < 0.01 then
      delete from public.hareket_gunlugu where t < now() - interval '120 days';
    end if;
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function public.hareket_yaz() from public, anon, authenticated;
create trigger hareket_yaz after insert or update or delete on public.kayit_deposu
  for each row execute function public.hareket_yaz();

-- Başlangıç: mevcut kayıtların son değişikliği günlüğe bir kez aktarılır (son 120 gün).
insert into public.hareket_gunlugu (firma_id, kullanici_id, alan, islem, t)
  select k.firma_id, k.degistiren, k.alan, 'guncelle', k.degisti
    from public.kayit_deposu k
   where k.degistiren is not null and k.alan <> 'ana/activity' and k.kayit not like '#%'
     and k.degisti > now() - interval '120 days'
   order by k.degisti;

-- Program sahibinin izleme ekranı. İçerik dönmez; yalnızca kim, hangi bölüm, ne zaman.
-- Dönen: {kullanicilar, son, gunler, bolumler}
create function public.platform_hareket() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_bugun date := public.bugun();
begin
  perform public.sahip_gerek();
  return jsonb_build_object(
    'kullanicilar', coalesce((select jsonb_agg(jsonb_build_object(
        'kullanici_id', u.kullanici_id, 'firma_id', u.firma_id, 'ad_soyad', u.ad_soyad, 'kullanici_adi', u.kullanici_adi,
        'rol', u.rol, 'etkin', u.etkin, 'olusturuldu', u.olusturuldu,
        'son_giris', (select a.last_sign_in_at from auth.users a where a.id = u.kullanici_id),
        'son_islem', (select max(h.t) from public.hareket_gunlugu h where h.kullanici_id = u.kullanici_id),
        'islem_bugun', (select count(*) from public.hareket_gunlugu h where h.kullanici_id = u.kullanici_id
                          and (h.t at time zone 'Europe/Istanbul')::date = v_bugun),
        'islem_7', (select count(*) from public.hareket_gunlugu h where h.kullanici_id = u.kullanici_id
                      and h.t > now() - interval '7 days')))
      from public.uyeler u), '[]'::jsonb),
    'son', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'firma_id', s.firma_id, 'kullanici_id', s.kullanici_id, 'alan', s.alan, 'islem', s.islem, 't', s.t) order by s.id desc)
      from (select * from public.hareket_gunlugu order by id desc limit 400) s), '[]'::jsonb),
    'gunler', coalesce((select jsonb_agg(jsonb_build_object('gun', g.gun, 'islem', g.islem, 'kullanici', g.kullanici) order by g.gun)
      from (select (h.t at time zone 'Europe/Istanbul')::date as gun, count(*) as islem, count(distinct h.kullanici_id) as kullanici
              from public.hareket_gunlugu h where h.t > now() - interval '14 days' group by 1) g), '[]'::jsonb),
    'bolumler', coalesce((select jsonb_agg(jsonb_build_object('firma_id', b.firma_id, 'alan', b.alan, 'islem', b.islem))
      from (select h.firma_id, h.alan, count(*) as islem from public.hareket_gunlugu h
             where h.t > now() - interval '30 days' group by 1, 2) b), '[]'::jsonb));
end $$;
revoke all on function public.platform_hareket() from public, anon;
