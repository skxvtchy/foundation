-- Progress posts: a before photo next to the after (photo_url), shared to the feed like any post.

alter table public.posts
  add column if not exists before_url text check (before_url is null or before_url like 'https://%');

alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts add constraint posts_kind_check check (kind in ('skincare', 'makeup', 'progress'));

-- Progress is skin progress: hiding your skincare hides it too.
drop policy if exists "read visible posts" on public.posts;
create policy "read visible posts" on public.posts for select to authenticated using (
  profile_id = public.my_profile_id()
  or exists (
    select 1 from public.profiles p
    where p.id = posts.profile_id
      and not p.deactivated
      and not (posts.kind in ('skincare', 'progress') and p.hide_skincare)
      and not (posts.kind = 'makeup' and p.hide_makeup)
      and (
        p.is_public
        or exists (select 1 from public.follows f where f.follower_id = public.my_profile_id() and f.following_id = p.id)
      )
  )
);
