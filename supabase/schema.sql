-- Cozy Journal: one table that holds every journal page, month page and settings item.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.

create table if not exists public.journal_items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null,             -- e.g. 'day:2026-12-10', 'month:2026-12', 'settings'
  value      jsonb       not null,             -- the page itself
  stamp      bigint      not null,             -- when it was edited on the device (ms), newest wins
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create index if not exists journal_items_user_updated on public.journal_items (user_id, updated_at);

-- Only you can see and change your own rows.
alter table public.journal_items enable row level security;

drop policy if exists "own rows: read"   on public.journal_items;
drop policy if exists "own rows: insert" on public.journal_items;
drop policy if exists "own rows: update" on public.journal_items;
drop policy if exists "own rows: delete" on public.journal_items;
create policy "own rows: read"   on public.journal_items for select using (auth.uid() = user_id);
create policy "own rows: insert" on public.journal_items for insert with check (auth.uid() = user_id);
create policy "own rows: update" on public.journal_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows: delete" on public.journal_items for delete using (auth.uid() = user_id);

-- Keep the newest edit when two devices save the same page, and stamp server time for syncing.
create or replace function public.journal_items_keep_newest()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.stamp < old.stamp then
    return null; -- an older copy: ignore it
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists journal_items_keep_newest on public.journal_items;
create trigger journal_items_keep_newest
  before insert or update on public.journal_items
  for each row execute function public.journal_items_keep_newest();
