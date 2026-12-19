-- One row per Amazon search the amazon-add function runs for a user, so each user gets a daily cap
-- (every search spends SerpApi credits). Only the function (service role) reads or writes it.
create table if not exists public.product_lookups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  query text not null,
  added int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists product_lookups_user_time_idx on public.product_lookups (user_id, created_at desc);

alter table public.product_lookups enable row level security;
-- No policies: the app can't read or write it directly.
