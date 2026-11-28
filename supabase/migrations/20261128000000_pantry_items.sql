-- DigiPan pantry sync.
-- Run once in the Supabase dashboard (SQL Editor → New query → paste → Run),
-- or with the Supabase CLI: supabase db push

create table if not exists public.pantry_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  quantity numeric not null check (quantity > 0),
  unit text not null check (char_length(btrim(unit)) between 1 and 30),
  location text not null check (location in ('Fridge', 'Freezer', 'Pantry')),
  purchased_on date not null,
  estimated_on date not null check (estimated_on >= purchased_on),
  -- Removed items are kept as tombstones so other devices learn about the removal.
  deleted_at timestamptz,
  -- Set by the server on every write; devices pull rows changed since their last sync.
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index if not exists pantry_items_user_updated_idx on public.pantry_items (user_id, updated_at);

create or replace function public.pantry_items_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists pantry_items_touch on public.pantry_items;
create trigger pantry_items_touch
  before insert or update on public.pantry_items
  for each row execute function public.pantry_items_touch();

-- Each signed-in person can only see and change their own items.
alter table public.pantry_items enable row level security;

drop policy if exists "Users read their own items" on public.pantry_items;
create policy "Users read their own items" on public.pantry_items
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own items" on public.pantry_items;
create policy "Users add their own items" on public.pantry_items
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their own items" on public.pantry_items;
create policy "Users update their own items" on public.pantry_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No delete policy: the app marks items deleted instead (see deleted_at).

revoke all on public.pantry_items from anon;
grant select, insert, update on public.pantry_items to authenticated;
