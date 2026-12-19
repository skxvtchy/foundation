-- Everything the app used to keep only on the phone, saved per account so it comes back on a new phone
-- or after a reinstall: journal entries, opened products, custom products and Glam history, plus a
-- private bucket for their photos. Written by the app's AppDataSync; each person sees only their own.
-- Photos are stored by file name (no folder) in the rows; the bucket path is `<user id>/<file name>`.

-- Journal entries ---------------------------------------------------------------------------------
create table if not exists public.journal_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,                          -- the phone's id (a timestamp string)
  date date not null,
  note text not null default '',
  product_ids text[] not null default '{}',
  look_id text,                              -- set when the entry came from an AI try-on
  rating smallint check (rating between 1 and 5),
  photo text,                                -- the front photo's file name in user-photos
  scan jsonb not null default '{}'::jsonb,   -- other face-scan angles: { left: "<file>", … }
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Opened products ----------------------------------------------------------------------------------
-- When the current one of each product was opened, for expiry reminders.
create table if not exists public.opened_products (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id text not null,
  opened_on date not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Custom products ----------------------------------------------------------------------------------
-- Products someone added themselves (not in the catalog). Private, unlike product_submissions.
create table if not exists public.custom_products (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,                          -- custom-<timestamp>
  name text not null,
  brand text not null default '',
  category text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Glam history -------------------------------------------------------------------------------------
-- Finished try-on generations. The AI links expire, so the photos are copied into user-photos.
create table if not exists public.glam_history (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  look_id text not null,
  look_name text not null default '',
  kind text not null check (kind in ('look', 'steps')),
  photos text[] not null default '{}',       -- file names in user-photos; steps in order
  created_at timestamptz not null,           -- when it was made on the phone
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Own rows only ------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['journal_entries', 'opened_products', 'custom_products', 'glam_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Photos -------------------------------------------------------------------------------------------
-- Private: these are face photos. The app reads them back through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-photos', 'user-photos', false, 15728640, array['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'])
on conflict (id) do update set public = false;

-- Each person can only touch the folder named after their own user id.
drop policy if exists "user photos read own folder" on storage.objects;
create policy "user photos read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'user-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "user photos upload own folder" on storage.objects;
create policy "user photos upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'user-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "user photos update own folder" on storage.objects;
create policy "user photos update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'user-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'user-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "user photos delete own folder" on storage.objects;
create policy "user photos delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'user-photos' and (storage.foldername(name))[1] = auth.uid()::text);
