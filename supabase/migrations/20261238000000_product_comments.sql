-- Product pages have comments too. They live in public.comments with post_id = 'product:<product id>',
-- so they get the same policies, blocking and reporting as post comments. They don't count toward
-- the free social scan, which is for engaging with people's posts.
create or replace function public.social_scan_status()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select id from profiles where user_id = auth.uid()),
  f as (select count(*)::int n from follows where follower_id in (select id from me)),
  e as (
    select count(distinct post_id)::int n from (
      select post_id from post_likes where profile_id in (select id from me)
      union
      select post_id from comments where profile_id in (select id from me) and post_id not like 'product:%'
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
