-- Per-section privacy: hide your skincare posts, makeup posts, or keep your product ratings
-- out of public rankings. Defaults keep everything shared, as before.

alter table public.profiles
  add column if not exists hide_skincare boolean not null default false,
  add column if not exists hide_makeup boolean not null default false,
  add column if not exists hide_ratings boolean not null default false;

-- Others see your posts only if your profile is visible to them AND that kind isn't hidden.
drop policy if exists "read visible posts" on public.posts;
create policy "read visible posts" on public.posts for select to authenticated using (
  profile_id = public.my_profile_id()
  or exists (
    select 1 from public.profiles p
    where p.id = posts.profile_id
      and not p.deactivated
      and not (posts.kind = 'skincare' and p.hide_skincare)
      and not (posts.kind = 'makeup' and p.hide_makeup)
      and (
        p.is_public
        or exists (select 1 from public.follows f where f.follower_id = public.my_profile_id() and f.following_id = p.id)
      )
  )
);

-- Public counts and the brand leaderboard skip ratings from people who keep them private.
create or replace function public.product_rating_summary(p_product text)
returns table (loves integer, oks integer, nopes integer, total integer)
language sql stable security definer set search_path = public as $$
  select
    count(*) filter (where rating = 'love')::int,
    count(*) filter (where rating = 'ok')::int,
    count(*) filter (where rating = 'nope')::int,
    count(*)::int
  from public.product_ratings r
  where r.product_id = p_product
    and not exists (select 1 from public.profiles pr where pr.user_id = r.user_id and pr.hide_ratings);
$$;

create or replace function public.brand_leaderboard(p_limit integer default 20)
returns table (brand text, score numeric, ratings integer, raters integer, loves integer)
language sql stable security definer set search_path = public as $$
  select p.brand,
         round(avg(case r.rating when 'love' then 10 when 'ok' then 6 else 2 end)::numeric, 1) as score,
         count(*)::int as ratings,
         count(distinct r.user_id)::int as raters,
         count(*) filter (where r.rating = 'love')::int as loves
  from public.product_ratings r
  join public.products p on p.id = r.product_id
  where p.brand <> ''
    and not exists (select 1 from public.profiles pr where pr.user_id = r.user_id and pr.hide_ratings)
  group by p.brand
  order by score desc, ratings desc, p.brand
  limit least(greatest(p_limit, 1), 100);
$$;
