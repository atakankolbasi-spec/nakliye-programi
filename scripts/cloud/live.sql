create table public.nt_space(
 company uuid primary key default gen_random_uuid(), branch uuid not null default gen_random_uuid(),
 owner_id uuid references auth.users, rev bigint not null default 0, data jsonb not null default '{}',
 push_key text, heartbeat timestamptz, last_success timestamptz, read_to bigint default 0
);
alter table public.nt_space enable row level security;
revoke all on public.nt_space from public,anon,authenticated;
grant select on public.nt_space to authenticated;
grant update(data,rev,read_to) on public.nt_space to authenticated;
grant select,update on public.nt_space to service_role;
create policy nt_owner on public.nt_space for all to authenticated using(owner_id=(select auth.uid()));
insert into public.nt_space default values;
create function public.nt_system(job text, public_key text default null, private_key jsonb default null, new_owner uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.nt_space; login text;
begin
 if job is null or job is distinct from (select decrypted_secret from vault.decrypted_secrets where name='nt_job') then raise exception 'denied';end if;
 select * into strict s from public.nt_space for update;
 if s.push_key is null and public_key is not null and private_key is not null then
   perform vault.create_secret(private_key::text,'nt_push');
   update public.nt_space set push_key=public_key where company=s.company returning * into s;
 end if;
 if s.owner_id is null and new_owner is not null then
   if not exists(select from auth.users where id=new_owner and raw_app_meta_data->>'nt_owner'='true') then raise exception 'owner';end if;
   update public.nt_space set owner_id=new_owner where company=s.company returning * into s;
   insert into public.nt_members(company,person,can_edit) values(s.company,new_owner,true);
 end if;
 if s.owner_id is null then select decrypted_secret into login from vault.decrypted_secrets where name='nt_owner';end if;
 update public.nt_space set heartbeat=now() where company=s.company;
 return jsonb_build_object('password',login,'publicKey',s.push_key,'privateKey',(select decrypted_secret::jsonb from vault.decrypted_secrets where name='nt_push'));
end; $$;
revoke all on function public.nt_system(text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.nt_system(text,text,jsonb,uuid) to service_role;

create function public.nt_store(expected bigint, payload jsonb, watch_list jsonb)
returns bigint language plpgsql security invoker set search_path='' as $$
declare s public.nt_space; line jsonb;
begin
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>8000000 then raise exception 'size';end if;
 update public.nt_space set data=payload,rev=rev+1 where owner_id=(select auth.uid()) and rev=expected returning * into s;
 if not found then raise exception 'conflict';end if;
 for line in select value from jsonb_array_elements(watch_list) loop
   if line->>'kind' not in ('T1','T2') or line->>'number' !~ '^[0-9]{2}[A-Z]{2}[A-Z0-9]{14}$' then raise exception 'format'; end if;
   if (line->>'open')::boolean then
     insert into public.nt_watch(company,branch,kind,mrn) values(s.company,s.branch,line->>'kind',line->>'number')
     on conflict(company,mrn) do nothing;
   end if;
   update public.nt_watch set active=(line->>'open')::boolean where company=s.company and mrn=line->>'number'
   and active is distinct from (line->>'open')::boolean;
 end loop;
 return s.rev;
end; $$;
revoke all on function public.nt_store(bigint,jsonb,jsonb) from public,anon;
grant execute on function public.nt_store(bigint,jsonb,jsonb) to authenticated;
create function public.nt_toggle() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.active<>old.active then new.due=now();new.lease=null;end if;
 return new;
end; $$;
revoke all on function public.nt_toggle() from public,anon,authenticated;
create trigger nt_reset before update of active on public.nt_watch for each row execute function public.nt_toggle();
notify pgrst,'reload schema';