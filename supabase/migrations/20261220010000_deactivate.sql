-- Deactivate: your profile and posts disappear for everyone else until you sign in again
-- (the app clears the flag when you do). Deleting the account is the permanent option.
alter table public.profiles add column if not exists deactivated boolean not null default false;

drop policy if exists "see public, own, or followed profiles" on public.profiles;
create policy "see public, own, or followed profiles" on public.profiles for select to authenticated using (
  user_id = auth.uid()
  or (
    not deactivated
    and (
      is_public
      or exists (select 1 from public.follows f where f.following_id = profiles.id and f.follower_id = public.my_profile_id())
    )
  )
);

drop policy if exists "read visible posts" on public.posts;
create policy "read visible posts" on public.posts for select to authenticated using (
  profile_id = public.my_profile_id()
  or exists (
    select 1 from public.profiles p
    where p.id = posts.profile_id
      and not p.deactivated
      and (
        p.is_public
        or exists (select 1 from public.follows f where f.follower_id = public.my_profile_id() and f.following_id = p.id)
      )
  )
);
