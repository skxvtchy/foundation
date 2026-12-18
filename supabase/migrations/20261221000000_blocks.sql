-- Blocking (App Store guideline 1.2): once either person blocks the other, neither sees the other's
-- profile, posts or comments, and any follow between them is removed.
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;

drop policy if exists "see your own blocks" on public.blocks;
create policy "see your own blocks" on public.blocks for select to authenticated
  using (blocker_id = public.my_profile_id());
drop policy if exists "unblock" on public.blocks;
create policy "unblock" on public.blocks for delete to authenticated
  using (blocker_id = public.my_profile_id());

-- True if you and `other` have blocked each other in either direction.
create or replace function public.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks
    where (blocker_id = my_profile_id() and blocked_id = other)
       or (blocker_id = other and blocked_id = my_profile_id())
  );
$$;

-- Blocks someone and removes follows both ways.
create or replace function public.block_profile(p_profile uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_profile_id();
begin
  if me is null or p_profile = me then raise exception 'Can''t block this account'; end if;
  insert into blocks (blocker_id, blocked_id) values (me, p_profile) on conflict do nothing;
  delete from follows where (follower_id = me and following_id = p_profile)
                         or (follower_id = p_profile and following_id = me);
end;
$$;
revoke all on function public.block_profile(uuid) from public;
grant execute on function public.block_profile(uuid) to authenticated;

-- Profiles (and so their posts and comments, whose policies check profile visibility) are hidden
-- from anyone they've blocked or who has blocked them.
drop policy if exists "see public, own, or followed profiles" on public.profiles;
create policy "see public, own, or followed profiles" on public.profiles for select to authenticated using (
  user_id = auth.uid()
  or (
    not deactivated
    and not public.blocked_with(id)
    and (
      is_public
      or exists (select 1 from public.follows f where f.following_id = profiles.id and f.follower_id = public.my_profile_id())
    )
  )
);
