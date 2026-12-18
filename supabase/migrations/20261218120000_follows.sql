-- Public profiles and follows for Baddies.
-- Applied with `supabase db push --remote` (or paste into SQL Editor → Run).

-- One public profile per person. Sample creators from the app's feed have no account (user_id is null).
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,24}$'),
  avatar_color text not null default '#D9507A' check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Accounts start public. Private accounts are hidden from search and only visible to their followers.
  is_public boolean not null default true,
  display_name text check (display_name is null or length(display_name) between 1 and 40),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows (following_id);

alter table public.profiles enable row level security;
alter table public.follows enable row level security;

-- The caller's own profile id (security definer so policies on profiles can use it without recursion).
create or replace function public.my_profile_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from profiles where user_id = auth.uid();
$$;

-- You can see public profiles, your own, and private ones you already follow.
drop policy if exists "profiles are public to members" on public.profiles;
drop policy if exists "see public, own, or followed profiles" on public.profiles;
create policy "see public, own, or followed profiles" on public.profiles for select to authenticated using (
  is_public
  or user_id = auth.uid()
  or exists (select 1 from public.follows f where f.following_id = profiles.id and f.follower_id = public.my_profile_id())
);
drop policy if exists "follows are public to members" on public.follows;
create policy "follows are public to members" on public.follows for select to authenticated using (true);

-- You can change your own username, colour and public/private setting.
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- You can only follow / unfollow as yourself.
drop policy if exists "follow as yourself" on public.follows;
create policy "follow as yourself" on public.follows for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = follower_id and p.user_id = auth.uid()));
drop policy if exists "unfollow as yourself" on public.follows;
create policy "unfollow as yourself" on public.follows for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = follower_id and p.user_id = auth.uid()));

-- True when nobody else has this username (and it's a valid one). Security definer so it also
-- sees private profiles: a private account's name is still taken.
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_username ~ '^[a-z0-9._]{3,24}$'
    and not exists (select 1 from profiles where username = p_username and user_id is distinct from auth.uid());
$$;

-- Returns the caller's profile, creating it on first call. Uses p_username when given and free,
-- otherwise a username based on their email (e.g. "maya.k" or "maya.k4821" if taken).
create or replace function public.ensure_my_profile(p_username text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v_profile profiles;
  v_base text;
  v_name text;
  v_colors text[] := array['#D9507A', '#C76B3A', '#2B1E24', '#E8A9AE', '#5A4F55', '#C99A7E', '#E8A86B', '#8E5A9B'];
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_profile from profiles where user_id = auth.uid();
  if found then return v_profile; end if;

  if p_username is not null and public.username_available(lower(p_username)) then
    insert into profiles (user_id, username, avatar_color)
    values (auth.uid(), lower(p_username), v_colors[1 + floor(random() * array_length(v_colors, 1))::int])
    returning * into v_profile;
    return v_profile;
  end if;

  v_base := left(regexp_replace(lower(split_part(coalesce(auth.jwt() ->> 'email', 'baddie'), '@', 1)), '[^a-z0-9._]', '', 'g'), 18);
  if length(v_base) < 3 then v_base := 'baddie'; end if;
  v_name := v_base;
  while exists (select 1 from profiles where username = v_name) loop
    v_name := v_base || floor(random() * 9000 + 1000)::int;
  end loop;

  insert into profiles (user_id, username, avatar_color)
  values (auth.uid(), v_name, v_colors[1 + floor(random() * array_length(v_colors, 1))::int])
  returning * into v_profile;
  return v_profile;
end $$;

-- Follower / following counts for any profile.
create or replace function public.follow_counts(p_profile uuid)
returns table (followers bigint, following bigint) language sql stable security invoker set search_path = public as $$
  select
    (select count(*) from follows where following_id = p_profile),
    (select count(*) from follows where follower_id = p_profile);
$$;

-- Sample creators shown in the app's feed and leaderboard, so there is someone to follow from day one.
insert into public.profiles (username, avatar_color) values
  ('glowwithmaya', '#C76B3A'),
  ('jas.beats', '#2B1E24'),
  ('skinbyari', '#E8A9AE'),
  ('linework.lu', '#111111'),
  ('noor.smokes', '#5A4F55'),
  ('every.day.em', '#C99A7E'),
  ('bronzedbybea', '#E8A86B')
on conflict (username) do nothing;

-- A few follows between the sample creators so their counts aren't all zero.
insert into public.follows (follower_id, following_id)
select a.id, b.id from public.profiles a, public.profiles b
where (a.username, b.username) in (
  ('jas.beats', 'glowwithmaya'), ('skinbyari', 'glowwithmaya'), ('linework.lu', 'glowwithmaya'),
  ('glowwithmaya', 'skinbyari'), ('every.day.em', 'skinbyari'), ('noor.smokes', 'linework.lu'),
  ('bronzedbybea', 'jas.beats'), ('glowwithmaya', 'jas.beats')
)
on conflict do nothing;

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
