-- Products people submit from the app when they can't find one in the catalog.
-- Reviewed by hand (Table Editor → product_submissions) before being added to the catalog.

create table if not exists public.product_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  brand text not null default '' check (char_length(brand) <= 80),
  category text not null check (char_length(category) between 1 and 40),
  status text not null default 'pending' check (status in ('pending', 'added', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists product_submissions_status_idx on public.product_submissions (status, created_at desc);

alter table public.product_submissions enable row level security;

-- Signed-in people can submit, only as themselves, and only as pending.
drop policy if exists "submit products" on public.product_submissions;
create policy "submit products" on public.product_submissions
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

-- And see their own submissions.
drop policy if exists "read own submissions" on public.product_submissions;
create policy "read own submissions" on public.product_submissions
  for select to authenticated
  using (user_id = auth.uid());

grant select, insert on public.product_submissions to authenticated;
