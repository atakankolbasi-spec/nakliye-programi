-- SADECE YENİ NAKLİYE PROJESİ. TASLAK, KENDİLİĞİNDEN ÇALIŞMAZ.
begin;
create table public.nt_members (
  id uuid primary key default gen_random_uuid(),
  company uuid not null, branch uuid, -- NULL = MERKEZ
  person uuid not null references auth.users(id),
  can_edit boolean not null default false, active boolean not null default true,
  unique nulls not distinct (company,branch,person)
);
create table public.nt_watch (
  id uuid primary key default gen_random_uuid(),
  company uuid not null, branch uuid not null,
  kind text not null check(kind in ('T1','T2')),
  mrn text not null check(mrn ~ '^[0-9]{2}[A-Z]{2}[A-Z0-9]{14}$'),
  active boolean not null default true,
  due timestamptz not null default now(), checked timestamptz, result text,
  events jsonb not null default '[]', lease uuid,
  unique(company,mrn)
);
create table public.nt_devices (
  id uuid primary key default gen_random_uuid(),
  person uuid not null default auth.uid() references auth.users(id),
  endpoint text unique not null check(length(endpoint) between 20 and 2000),
  active boolean not null default true
);
create table public.nt_changes (
  id bigint generated always as identity primary key,
  doc uuid not null references public.nt_watch,
  movement jsonb not null, detected timestamptz not null default now(),
  unique(doc,movement)
);
create table public.nt_delivery (
  change_id bigint references public.nt_changes,
  device uuid references public.nt_devices,
  due timestamptz not null default now(), attempts int not null default 0,
  lease uuid, result text, primary key(change_id,device)
);
alter table public.nt_members enable row level security;
alter table public.nt_watch enable row level security;
alter table public.nt_devices enable row level security;
alter table public.nt_changes enable row level security;
alter table public.nt_delivery enable row level security;
revoke all on public.nt_members,public.nt_watch,public.nt_devices,public.nt_changes,public.nt_delivery from public,anon,authenticated;
grant select,insert,update on public.nt_members,public.nt_watch,public.nt_devices,public.nt_changes,public.nt_delivery to service_role;
grant select on public.nt_members,public.nt_changes,public.nt_devices to authenticated;
grant select(id,company,branch,kind,mrn,active,checked,result,events), insert(company,branch,kind,mrn),update(active) on public.nt_watch to authenticated;
grant insert(endpoint),update(active) on public.nt_devices to authenticated;
create policy own_membership on public.nt_members for select to authenticated using (person=(select auth.uid()) and active);
create policy own_device on public.nt_devices for all to authenticated
 using(person=(select auth.uid())) with check(person=(select auth.uid()) and exists(select 1 from public.nt_members));
create policy read_docs on public.nt_watch for select to authenticated using (
 exists(select 1 from public.nt_members m where m.company=nt_watch.company and (m.branch is null or m.branch=nt_watch.branch)));
create policy edit_docs on public.nt_watch for all to authenticated using (
 exists(select 1 from public.nt_members m where m.can_edit and m.company=nt_watch.company and (m.branch is null or m.branch=nt_watch.branch)));
create policy read_updates on public.nt_changes for select to authenticated using (
 exists(select 1 from public.nt_watch w where w.id=nt_changes.doc));
create index nt_next on public.nt_watch(due) where active;
create index nt_send on public.nt_delivery(due) where result is null;
create index nt_people on public.nt_members(person) where active;

create function public.nt_pick() returns setof public.nt_watch language sql security invoker set search_path='' as $$
 update public.nt_watch set lease=gen_random_uuid(),due=now()+interval '4 minutes'
 where id in (select id from public.nt_watch where active and due<=now()
 order by due limit 4 for update skip locked) returning *
$$;
create function public.nt_save(p_id uuid,p_lease uuid,p_result text,p_events jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare w public.nt_watch; movement jsonb; change_no bigint;
begin
 select * into w from public.nt_watch where id=p_id and active and lease=p_lease for update;
 if not found then return; end if;
 if p_result='ok' and jsonb_array_length(p_events)>0 then
   movement:=p_events->-1;
   if (jsonb_array_length(w.events)>0 or w.result='empty') and not w.events @> jsonb_build_array(movement) then
     insert into public.nt_changes(doc,movement) values(w.id,movement)
       on conflict do nothing returning id into change_no;
     if change_no is not null then
       insert into public.nt_delivery(change_id,device)
       select change_no,d.id from public.nt_devices d where d.active and exists (
         select 1 from public.nt_members m where m.active and m.person=d.person and
         m.company=w.company and (m.branch is null or m.branch=w.branch));
     end if;
   end if;
 else p_events:=w.events; end if;
 update public.nt_watch set checked=now(),due=now()+interval '30 minutes',result=p_result,
 events=p_events,lease=null where id=w.id;
end; $$;
create function public.nt_send_pick() returns table(change_id bigint,device uuid,lease uuid,endpoint text)
language sql security invoker set search_path='' as $$
 with eligible as (
   select q.change_id,q.device,d.endpoint from public.nt_delivery q
   join public.nt_devices d on d.id=q.device and d.active
   join public.nt_changes c on c.id=q.change_id
   join public.nt_watch w on w.id=c.doc and w.active
   where q.result is null and q.due<=now() and q.attempts<6 and c.detected>now()-interval '24 hours'
   and exists(select 1 from public.nt_members m where m.active and m.person=d.person
     and m.company=w.company and (m.branch is null or m.branch=w.branch))
   order by q.due limit 10 for update of q skip locked
 )
 update public.nt_delivery q set attempts=q.attempts+1,lease=gen_random_uuid(),
 due=now()+interval '3 minutes' * (q.attempts+1)
 from eligible e where q.change_id=e.change_id and q.device=e.device
 returning q.change_id,q.device,q.lease,e.endpoint
$$;
create function public.nt_sent(p_id bigint,p_device uuid,p_lease uuid,p_result text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.nt_delivery set result=case when p_result='retry' and attempts<6 then null else p_result end,lease=null
 where change_id=p_id and device=p_device and lease=p_lease;
 if found and p_result='gone' then update public.nt_devices set active=false where id=p_device; end if;
end; $$;
revoke execute on function public.nt_pick(), public.nt_save(uuid,uuid,text,jsonb), public.nt_send_pick(), public.nt_sent(bigint,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.nt_pick(), public.nt_save(uuid,uuid,text,jsonb), public.nt_send_pick(), public.nt_sent(bigint,uuid,uuid,text) to service_role;
commit;