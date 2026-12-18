-- Web waitlist, and a server-side record of who has finished onboarding.
-- Applied with `supabase db push` (linked project).

-- ── Onboarding ───────────────────────────────────────────────────────────────
-- One row per account once onboarding is finished, so a new phone (or the website) knows the
-- person has onboarded before and can restore their skin answers instead of asking again.
-- Kept in its own table, not on `profiles`, because profiles are readable by other members.
-- Only the skin/shopping answers live here: name, gender, birthday and photos stay on the phone.
create table if not exists public.onboarding (
  user_id uuid primary key references auth.users (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 8192),
  onboarded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.onboarding enable row level security;

drop policy if exists "read own onboarding" on public.onboarding;
create policy "read own onboarding" on public.onboarding for select to authenticated
  using (user_id = auth.uid());

-- Saves (or updates) the caller's onboarding answers. Keeps the first onboarded_at.
create or replace function public.save_onboarding(p_answers jsonb)
returns public.onboarding language plpgsql security definer set search_path = public as $$
declare v_row onboarding;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into onboarding (user_id, answers) values (auth.uid(), coalesce(p_answers, '{}'::jsonb))
  on conflict (user_id) do update set answers = excluded.answers, updated_at = now()
  returning * into v_row;
  return v_row;
end $$;
revoke all on function public.save_onboarding(jsonb) from public;
grant execute on function public.save_onboarding(jsonb) to authenticated;

-- ── Waitlist ─────────────────────────────────────────────────────────────────
-- People who made an account on the website. An account is all it takes to join.
create table if not exists public.waitlist (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  source text not null default 'web' check (source in ('web', 'app')),
  created_at timestamptz not null default now()
);
create index if not exists waitlist_created_idx on public.waitlist (created_at);
alter table public.waitlist enable row level security;

drop policy if exists "read own waitlist spot" on public.waitlist;
create policy "read own waitlist spot" on public.waitlist for select to authenticated
  using (user_id = auth.uid());

-- Adds the caller to the waitlist (once) and returns their status.
-- onboarded: they've already finished onboarding in the app.
-- position: 1-based place in line; total: everyone on the list.
create or replace function public.join_waitlist(p_source text default 'web')
returns table (joined_at timestamptz, "position" bigint, total bigint, onboarded boolean)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into waitlist (user_id, email, source)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', ''), case when p_source = 'app' then 'app' else 'web' end)
  on conflict (user_id) do nothing;
  return query select * from my_waitlist_status();
end $$;

-- The caller's waitlist status without joining. Empty joined_at/position when not on the list.
create or replace function public.my_waitlist_status()
returns table (joined_at timestamptz, "position" bigint, total bigint, onboarded boolean)
language sql stable security definer set search_path = public as $$
  select
    w.created_at,
    case when w.user_id is null then null
         else (select count(*) from waitlist x where (x.created_at, x.user_id) <= (w.created_at, w.user_id)) end,
    (select count(*) from waitlist),
    exists (select 1 from onboarding o where o.user_id = auth.uid())
  from (select auth.uid() as uid) me
  left join waitlist w on w.user_id = me.uid;
$$;

revoke all on function public.join_waitlist(text) from public;
revoke all on function public.my_waitlist_status() from public;
grant execute on function public.join_waitlist(text) to authenticated;
grant execute on function public.my_waitlist_status() to authenticated;
