-- Staff admins: who may invite / remove staff from inside the app.
-- Run once in the Supabase SQL editor (safe to run again).
create table if not exists public.staff_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.staff_admins enable row level security;
revoke all on public.staff_admins from anon;
grant select on public.staff_admins to authenticated;
drop policy if exists "read own admin row" on public.staff_admins;
create policy "read own admin row" on public.staff_admins
  for select to authenticated using (user_id = (select auth.uid()));

-- First admin: the owner's app account.
insert into public.staff_admins (user_id)
select id from auth.users where lower(email) = 'kanob.jin@gmail.com'
on conflict do nothing;
