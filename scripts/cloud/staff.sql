create table public.nt_staff (
 company uuid not null references public.nt_space(company),
 person uuid primary key references auth.users(id),
 username text not null unique check (username ~ '^[a-z][a-z0-9._-]{2,31}$' and username <> 'admin'),
 screens text[] not null,
 enabled boolean not null default true,
 changed timestamptz not null default now()
);
alter table public.nt_staff enable row level security;
revoke all on public.nt_staff from public,anon,authenticated;
grant select,insert,update on public.nt_staff to service_role;
