-- Referral system for Baddies. Applied with `supabase db push` (or paste into SQL Editor → Run).

create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  referred_id uuid primary key references auth.users (id) on delete cascade, -- one referrer per person
  referrer_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  check (referred_id <> referrer_id)
);

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;

-- Users can read their own code and the referrals they made or received. Writes go through the functions below.
create policy "read own code" on public.referral_codes for select using (auth.uid() = user_id);
create policy "read own referrals" on public.referrals for select
  using (auth.uid() = referrer_id or auth.uid() = referred_id);

create or replace function public.register_referral_code(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into referral_codes (user_id, code) values (auth.uid(), upper(p_code))
  on conflict (user_id) do nothing;
end $$;

create or replace function public.redeem_referral(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select user_id into v_owner from referral_codes where code = upper(p_code);
  if v_owner is null then return 'unknown-code'; end if;
  if v_owner = auth.uid() then return 'own-code'; end if;
  insert into referrals (referred_id, referrer_id, code) values (auth.uid(), v_owner, upper(p_code))
  on conflict (referred_id) do nothing;
  if not found then return 'already-redeemed'; end if;
  return 'ok';
end $$;

create or replace function public.my_referral_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from referrals where referrer_id = auth.uid();
$$;

grant execute on function public.register_referral_code(text), public.redeem_referral(text), public.my_referral_count()
  to authenticated;
