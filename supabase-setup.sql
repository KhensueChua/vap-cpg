-- Run in Supabase SQL Editor as project administrator.
create table if not exists public.vap_cases (
 id text primary key,
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 revision integer not null default 0 check (revision >= 0),
 created_at timestamptz not null default now()
);
alter table public.vap_cases enable row level security;
revoke all on public.vap_cases from anon, authenticated;
grant select, delete on public.vap_cases to authenticated;
grant insert (id, owner_id, payload) on public.vap_cases to authenticated;
grant update (payload, revision) on public.vap_cases to authenticated;
drop policy if exists vap_read on public.vap_cases;
drop policy if exists vap_create on public.vap_cases;
drop policy if exists vap_edit on public.vap_cases;
drop policy if exists vap_delete on public.vap_cases;
create policy vap_read on public.vap_cases for select to authenticated using (true);
create policy vap_create on public.vap_cases for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy vap_edit on public.vap_cases for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy vap_delete on public.vap_cases for delete to authenticated using ((select auth.uid()) = owner_id);
