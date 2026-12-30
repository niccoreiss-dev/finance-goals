create table public.finance_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.finance_snapshots enable row level security;

revoke all on public.finance_snapshots from anon;
grant select, insert, update on public.finance_snapshots to authenticated;

create policy "cada usuario acessa somente os proprios dados"
on public.finance_snapshots for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
