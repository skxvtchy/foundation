-- Glam usage: one row per scan. A full-look try-on is one scan, and a whole set of step photos
-- (all 4–5 steps, made at the same time) is also one scan. Written only by the tryon function.
create table if not exists public.glam_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('look', 'steps')),
  look_id text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists glam_scans_user_month on public.glam_scans (user_id, created_at);
alter table public.glam_scans enable row level security;
create policy "read own glam scans" on public.glam_scans for select using (auth.uid() = user_id);

-- Scans used this calendar month, for the Glam screen.
create or replace function public.my_glam_scans_this_month()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from glam_scans where user_id = auth.uid() and created_at >= date_trunc('month', now());
$$;
grant execute on function public.my_glam_scans_this_month() to authenticated;
