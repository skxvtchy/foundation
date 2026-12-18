-- Posts: share a skincare routine or makeup look (photo, products, score, caption) to the feed.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('skincare', 'makeup')),
  caption text not null default '' check (char_length(caption) <= 500),
  product_ids text[] not null default '{}',
  score numeric(3,1) check (score between 0 and 10),
  photo_url text check (photo_url is null or photo_url like 'https://%'),
  created_at timestamptz not null default now()
);
create index if not exists posts_recent on public.posts (created_at desc);

alter table public.posts enable row level security;

-- Visible if it's yours, the author is public, or you follow the author.
drop policy if exists "read visible posts" on public.posts;
create policy "read visible posts" on public.posts for select to authenticated using (
  profile_id = public.my_profile_id()
  or exists (select 1 from public.profiles p where p.id = posts.profile_id and p.is_public)
  or exists (select 1 from public.follows f where f.follower_id = public.my_profile_id() and f.following_id = posts.profile_id)
);
drop policy if exists "insert own posts" on public.posts;
create policy "insert own posts" on public.posts for insert to authenticated
  with check (profile_id = public.my_profile_id());
drop policy if exists "delete own posts" on public.posts;
create policy "delete own posts" on public.posts for delete to authenticated
  using (profile_id = public.my_profile_id());

-- Post photos: public bucket, each user writes only to their own folder.
insert into storage.buckets (id, name, public) values ('posts', 'posts', true)
  on conflict (id) do nothing;
drop policy if exists "post photos insert own" on storage.objects;
create policy "post photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "post photos delete own" on storage.objects;
create policy "post photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);
