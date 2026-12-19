-- Tells the app when to ask people to update. One row per platform, edited in the Table Editor:
--   min_version     below this the app is blocked until they update (e.g. a breaking backend change)
--   latest_version  below this they get a dismissible "update available" prompt
--   store_url       where the Update button goes (App Store / Play Store page)
--   message         optional text shown in the prompt
-- Versions are the app's marketing version (app.json "version"), compared number by number: 1.10.0 > 1.9.2.
create table if not exists public.app_config (
  platform text primary key check (platform in ('ios', 'android')),
  min_version text not null default '0.0.0' check (min_version ~ '^\d+(\.\d+){0,2}$'),
  latest_version text not null default '0.0.0' check (latest_version ~ '^\d+(\.\d+){0,2}$'),
  store_url text,
  message text check (message is null or length(message) <= 300),
  updated_at timestamptz not null default now()
);

alter table public.app_config enable row level security;

-- Everyone can read it, signed in or not (the check runs before sign-in). Only the dashboard writes.
drop policy if exists "read app config" on public.app_config;
create policy "read app config" on public.app_config for select to anon, authenticated using (true);
grant select on public.app_config to anon, authenticated;

-- Start with no prompts: nobody is behind 0.0.0.
insert into public.app_config (platform) values ('ios'), ('android') on conflict (platform) do nothing;
