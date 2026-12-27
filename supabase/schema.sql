-- Pastry Costing & QC · Supabase schema
-- Run once in Supabase: SQL Editor → New query → paste everything → Run.
-- Safe to run again.

-- Records who changed a row last
create or replace function public.set_updated_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

-- Tables: one JSON document per row, readable and writable by signed-in staff only
do $$
declare t text;
begin
  foreach t in array array['ingredients','recipes','templates','batches','settings'] loop
    execute format($f$
      create table if not exists public.%I (
        id          text primary key,
        data        jsonb not null,
        updated_at  timestamptz not null default now(),
        updated_by  uuid references auth.users(id) on delete set null
      )$f$, t);

    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "staff read" on public.%I', t);
    execute format('drop policy if exists "staff write" on public.%I', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "staff write" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    execute format('drop trigger if exists set_updated_by on public.%I', t);
    execute format('create trigger set_updated_by before insert or update on public.%I for each row execute function public.set_updated_by()', t);

    -- live updates between staff devices
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Photo storage: public bucket (anyone with a photo's link can view it), only signed-in staff can upload or delete
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "staff read photos" on storage.objects;
drop policy if exists "staff upload photos" on storage.objects;
drop policy if exists "staff update photos" on storage.objects;
drop policy if exists "staff delete photos" on storage.objects;
create policy "staff read photos" on storage.objects for select to authenticated using (bucket_id = 'photos');
create policy "staff upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'photos');
create policy "staff update photos" on storage.objects for update to authenticated using (bucket_id = 'photos') with check (bucket_id = 'photos');
create policy "staff delete photos" on storage.objects for delete to authenticated using (bucket_id = 'photos');
