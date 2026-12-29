-- BOŞ DENEME PROJESİ, ZAMANLAMA BAŞLAMADAN ÖNCE. DEĞİŞİKLİKLER GERİ ALINIR.
begin;
do $$
declare
 w public.nt_watch;
 first_event jsonb:='[{"utc":"2026-05-01T00:00Z","state":"HAREKET İZNİ VERİLDİ","country":"TÜRKİYE"}]';
 two_events jsonb:=first_event || '[{"utc":"2026-05-02T00:00Z","state":"VARIŞ BİLDİRİLDİ","country":"ROMANYA"}]'::jsonb;
begin
 if exists(select from public.nt_watch) then raise exception 'BOŞ TEST PROJESİ GEREKLİ'; end if;
 if has_function_privilege('authenticated','public.nt_pick()','execute')
 or has_table_privilege('anon','public.nt_devices','select')
 or has_column_privilege('authenticated','public.nt_watch','events','update')
 then raise exception 'YETKİ KONTROLÜ'; end if;
 insert into public.nt_watch(company,branch,kind,mrn) values(gen_random_uuid(),gen_random_uuid(),'T1','26TRDEMO0000000001');
 select * into strict w from public.nt_pick();
 if exists(select from public.nt_pick()) then raise exception 'ÇİFT SORGU'; end if;
 perform public.nt_save(w.id,w.lease,'ok',first_event);
 if exists(select from public.nt_changes) then raise exception 'İLK KAYIT BİLDİRİMİ'; end if;
 update public.nt_watch set due=now() where id=w.id;
 select * into strict w from public.nt_pick();
 perform public.nt_save(w.id,w.lease,'ok',two_events);
 update public.nt_watch set due=now() where id=w.id;
 select * into strict w from public.nt_pick();
 perform public.nt_save(w.id,w.lease,'ok',two_events);
 if (select count(*) from public.nt_changes)<>1 then raise exception 'TEKRAR KONTROLÜ'; end if;
 update public.nt_watch set active=false,due=now() where id=w.id;
 if exists(select from public.nt_pick()) then raise exception 'KAPALI BELGE'; end if;
end; $$;
rollback;