-- Ratings become 1–5 stars with an optional note (both private to the person, like the rating itself).
-- `rating` (love / ok / nope) stays filled for older app versions: 4–5 stars = love, 3 = ok, 1–2 = nope.
alter table public.product_ratings add column if not exists stars smallint check (stars between 1 and 5);
alter table public.product_ratings add column if not exists note text check (char_length(note) <= 500);
update public.product_ratings
   set stars = case rating when 'love' then 5 when 'ok' then 3 else 1 end
 where stars is null;

-- Everyone's ratings for one product: counts and the average stars (no identities, no notes).
drop function if exists public.product_rating_summary(text);
create function public.product_rating_summary(p_product text)
returns table (loves integer, oks integer, nopes integer, total integer, avg_stars numeric)
language sql stable security definer set search_path = public as $$
  select
    count(*) filter (where coalesce(r.stars, 0) >= 4)::int,
    count(*) filter (where r.stars = 3)::int,
    count(*) filter (where r.stars <= 2)::int,
    count(*)::int,
    round(avg(r.stars)::numeric, 1)
  from public.product_ratings r
  where r.product_id = p_product
    and not exists (select 1 from public.profiles pr where pr.user_id = r.user_id and pr.hide_ratings);
$$;
revoke all on function public.product_rating_summary(text) from public;
grant execute on function public.product_rating_summary(text) to anon, authenticated;

-- Brands by everyone's stars (average out of 5).
drop function if exists public.brand_leaderboard(integer);
create function public.brand_leaderboard(p_limit integer default 20)
returns table (brand text, score numeric, ratings integer, raters integer, loves integer)
language sql stable security definer set search_path = public as $$
  select p.brand,
         round(avg(r.stars)::numeric, 1) as score,
         count(*)::int as ratings,
         count(distinct r.user_id)::int as raters,
         count(*) filter (where r.stars >= 4)::int as loves
  from public.product_ratings r
  join public.products p on p.id = r.product_id
  where p.brand <> '' and r.stars is not null
    and not exists (select 1 from public.profiles pr where pr.user_id = r.user_id and pr.hide_ratings)
  group by p.brand
  order by score desc, ratings desc, p.brand
  limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.brand_leaderboard(integer) from public;
grant execute on function public.brand_leaderboard(integer) to anon, authenticated;

-- Products ranked half by how many people use them, half by their stars.
--   use   = people using it (opened it, or logged it in their journal) / the most-used product's count
--   stars = average stars pulled toward 3 until a product has a few ratings ((3*3 + sum) / (3 + n)), / 5
--   score = 0.5 * use + 0.5 * stars
-- Shop products ("obf:<code>") and catalog products only; nobody's own custom products. Counts only.
create or replace function public.product_leaderboard(p_skincare text[], p_makeup boolean, p_limit integer default 30)
returns table (
  product_id text, name text, brand text, category text, image_url text,
  users integer, ratings integer, avg_stars numeric, score numeric
)
language sql stable security definer set search_path = public as $$
  with used as (
    select product_id, count(distinct user_id) as users from (
      select user_id, product_id from public.opened_products
      union
      select user_id, unnest(product_ids) from public.journal_entries
    ) u
    where product_id not like 'custom-%'
    group by product_id
  ),
  rated as (
    select r.product_id, count(*) as n, sum(r.stars) as total, avg(r.stars) as avg_stars
    from public.product_ratings r
    where r.stars is not null and r.product_id not like 'custom-%'
      and not exists (select 1 from public.profiles pr where pr.user_id = r.user_id and pr.hide_ratings)
    group by r.product_id
  ),
  scored as (
    select coalesce(u.product_id, r.product_id) as product_id,
           coalesce(u.users, 0) as users, coalesce(r.n, 0) as n, r.avg_stars,
           (9 + coalesce(r.total, 0))::numeric / (3 + coalesce(r.n, 0)) / 5 as star_part
    from used u full join rated r on r.product_id = u.product_id
  ),
  named as (
    select s.*, coalesce(b.name, p.name) as name, coalesce(b.brand, p.brand, '') as brand,
           coalesce(b.app_category, p.category) as category, b.image_url
    from scored s
    left join public.beauty_products b on s.product_id like 'obf:%' and b.code = substring(s.product_id from 5)
    left join public.products p on p.id = s.product_id
  )
  select product_id, name, brand, category, image_url, users::int, n::int, round(avg_stars::numeric, 1),
         round((0.5 * users::numeric / greatest((select max(users) from named), 1) + 0.5 * star_part)::numeric, 4) as score
  from named
  where name is not null
    and (case when category = any(p_skincare) then not p_makeup else p_makeup end)
  order by score desc, users desc, n desc
  limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.product_leaderboard(text[], boolean, integer) from public;
grant execute on function public.product_leaderboard(text[], boolean, integer) to anon, authenticated;
