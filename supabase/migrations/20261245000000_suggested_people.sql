-- People to follow, shown on Explore's Following tab, signed in or not. The profiles table itself stays
-- readable by signed-in users only; this returns just the public fields of public, active accounts that
-- belong to a real login. People who posted lately come first.
create or replace function public.suggested_people(p_limit int default 24)
returns table (id uuid, username text, avatar_color text, is_public boolean, display_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username::text, p.avatar_color::text, p.is_public, p.display_name::text, p.avatar_url::text
  from profiles p
  where p.is_public
    and not p.deactivated
    and p.user_id is not null
    and p.user_id is distinct from auth.uid()
    and not blocked_with(p.id)
  order by (select max(x.created_at) from posts x where x.profile_id = p.id) desc nulls last, p.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;
revoke all on function public.suggested_people(int) from public;
grant execute on function public.suggested_people(int) to anon, authenticated;

notify pgrst, 'reload schema';
