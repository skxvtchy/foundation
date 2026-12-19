-- One free face scan for getting involved: follow 5 people and like or comment on 5 posts.
-- Likes used to live only on the phone; they're stored here so the server can check the goal.

create table if not exists public.post_likes (
  post_id text not null check (length(post_id) between 1 and 64),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);
alter table public.post_likes enable row level security;
create policy "own likes" on public.post_likes for all to authenticated
  using (profile_id in (select id from public.profiles where user_id = auth.uid()))
  with check (profile_id in (select id from public.profiles where user_id = auth.uid()));
grant select, insert, delete on public.post_likes to authenticated;

create table if not exists public.social_scans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  used_at timestamptz not null default now()
);
alter table public.social_scans enable row level security;
create policy "read own social scan" on public.social_scans for select using (auth.uid() = user_id);

-- Progress toward the free scan: { follows, engaged, status: 'locked' | 'available' | 'used' }.
-- engaged = different posts you've liked or commented on.
create or replace function public.social_scan_status()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select id from profiles where user_id = auth.uid()),
  f as (select count(*)::int n from follows where follower_id in (select id from me)),
  e as (
    select count(distinct post_id)::int n from (
      select post_id from post_likes where profile_id in (select id from me)
      union
      select post_id from comments where profile_id in (select id from me)
    ) x
  )
  select jsonb_build_object(
    'follows', (select n from f),
    'engaged', (select n from e),
    'status', case
      when exists (select 1 from social_scans where user_id = auth.uid()) then 'used'
      when (select n from f) >= 5 and (select n from e) >= 5 then 'available'
      else 'locked' end
  );
$$;

create or replace function public.use_social_scan()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if (public.social_scan_status() ->> 'status') <> 'available' then return false; end if;
  insert into social_scans (user_id) values (auth.uid()) on conflict do nothing;
  return found;
end $$;

grant execute on function public.social_scan_status(), public.use_social_scan() to authenticated;
