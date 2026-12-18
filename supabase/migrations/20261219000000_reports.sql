-- Reports: anyone signed in can report an account or one of its posts.
-- A reported account is made private and stays private until a moderator clears it
-- (set under_review = false with the service role / SQL editor).

alter table public.profiles add column if not exists under_review boolean not null default false;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id text,
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (reporter_id <> profile_id)
);
create unique index if not exists reports_once on public.reports (reporter_id, profile_id, coalesce(post_id, ''));

alter table public.reports enable row level security;
-- Reporters can see their own reports; nobody else reads them through the API.
drop policy if exists "read own reports" on public.reports;
create policy "read own reports" on public.reports for select to authenticated
  using (reporter_id = public.my_profile_id());

-- Users can't lift a review themselves, and can't go public while under review.
create or replace function public.guard_under_review() returns trigger
language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') then
    new.under_review := old.under_review;
  end if;
  if new.under_review then
    new.is_public := false;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_under_review on public.profiles;
create trigger profiles_guard_under_review before update on public.profiles
  for each row execute function public.guard_under_review();

-- Files a report and puts the account under review (private) straight away.
create or replace function public.report_profile(p_profile uuid, p_reason text, p_post text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_profile_id();
begin
  if me is null then raise exception 'Sign in to report.'; end if;
  if me = p_profile then raise exception 'You can’t report yourself.'; end if;
  insert into public.reports (reporter_id, profile_id, post_id, reason)
    values (me, p_profile, p_post, left(coalesce(nullif(trim(p_reason), ''), 'Other'), 200))
    on conflict do nothing;
  update public.profiles set under_review = true, is_public = false where id = p_profile;
end $$;

revoke all on function public.report_profile(uuid, text, text) from public, anon;
grant execute on function public.report_profile(uuid, text, text) to authenticated;
