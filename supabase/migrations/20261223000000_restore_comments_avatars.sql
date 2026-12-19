-- Repair: 20261218120000_follows.sql was pushed before its comments table, username_available()
-- and avatars bucket were added to it, so production never got them (Supabase doesn't re-run an
-- applied migration). This re-applies just those parts. Every statement is safe to run twice.

-- True when nobody else has this username (and it's a valid one). Security definer so it also
-- sees private profiles: a private account's name is still taken.
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_username ~ '^[a-z0-9._]{3,24}$'
    and not exists (select 1 from profiles where username = p_username and user_id is distinct from auth.uid());
$$;

-- Comments on feed posts. post_id is the post's id in the app (sample posts are "p1", "p2", ...).
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id text not null check (length(post_id) between 1 and 64),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists comments_post_idx on public.comments (post_id, created_at);

alter table public.comments enable row level security;

-- Signed-in people can read comments (from profiles they're allowed to see).
drop policy if exists "read comments" on public.comments;
create policy "read comments" on public.comments for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = profile_id));

-- You can only comment as yourself, and delete your own comments.
drop policy if exists "comment as yourself" on public.comments;
create policy "comment as yourself" on public.comments for insert to authenticated
  with check (profile_id = public.my_profile_id());
drop policy if exists "delete own comments" on public.comments;
create policy "delete own comments" on public.comments for delete to authenticated
  using (profile_id = public.my_profile_id());

-- A few comments on the sample posts so the threads aren't empty.
insert into public.comments (post_id, profile_id, body)
select v.post_id, p.id, v.body
from (values
  ('p1', 'skinbyari', 'Obsessed with this blush placement 😍'),
  ('p1', 'jas.beats', 'Date night ready 🔥🔥'),
  ('p2', 'glowwithmaya', 'That line is SO clean 💋'),
  ('p2', 'linework.lu', 'Blotting tip saved me 🙌')
) as v (post_id, username, body)
join public.profiles p on p.username = v.username
where not exists (select 1 from public.comments c where c.post_id = v.post_id and c.body = v.body);

-- Profile pictures: public bucket, each person writes only inside their own folder (<user id>/...).
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;

drop policy if exists "avatar upload own folder" on storage.objects;
create policy "avatar upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar update own folder" on storage.objects;
create policy "avatar update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar delete own folder" on storage.objects;
create policy "avatar delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
