-- Public brand leaderboard: everyone's ratings rolled up by brand (counts only, no identities).
-- Score out of 10: love = 10, ok = 6, nope = 2, averaged over every rating of the brand's products.

insert into public.products (id, name, brand, category, tier, skin, concerns, beginner, blurb) values
  ('milani-make-it-last', 'Make It Last Setting Spray', 'Milani', 'setting', 1, '{}', '{}', true, 'Budget mist that keeps makeup in place all day.'),
  ('nyx-matte-setting', 'Matte Finish Setting Spray', 'NYX', 'setting', 1, '{oily,combo}', '{pores}', false, 'Cuts shine and locks in a matte finish.'),
  ('mac-fix-plus', 'Prep + Prime Fix+', 'MAC', 'setting', 2, '{dry,normal,combo}', '{}', false, 'Hydrating mist that melts powder into skin.'),
  ('urban-decay-all-nighter', 'All Nighter Setting Spray', 'Urban Decay', 'setting', 3, '{}', '{}', false, 'Long-wear lock for up to 16 hours.')
on conflict (id) do nothing;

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
  group by p.brand
  order by score desc, ratings desc, p.brand
  limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.brand_leaderboard(integer) from public;
grant execute on function public.brand_leaderboard(integer) to anon, authenticated;
