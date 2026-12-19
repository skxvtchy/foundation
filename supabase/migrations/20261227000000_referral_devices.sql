-- Invite 3 friends → one free face scan. Each phone counts once, so making extra accounts on one phone
-- doesn't add invites. The phone ID is a random value kept in the iOS Keychain (it survives reinstalls).

alter table public.referral_codes add column if not exists device_id text;
alter table public.referrals add column if not exists device_id text;
-- One redemption per phone, ever, whichever code it was.
create unique index if not exists referrals_one_per_device on public.referrals (device_id) where device_id is not null;

create table if not exists public.invite_scans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  used_at timestamptz
);
alter table public.invite_scans enable row level security;
create policy "read own invite scan" on public.invite_scans for select using (auth.uid() = user_id);

create or replace function public.register_referral_code(p_code text, p_device text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into referral_codes (user_id, code, device_id) values (auth.uid(), upper(p_code), p_device)
  on conflict (user_id) do update set device_id = coalesce(excluded.device_id, referral_codes.device_id);
end $$;

drop function if exists public.redeem_referral(text);
create or replace function public.redeem_referral(p_code text, p_device text)
returns text language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if coalesce(p_device, '') = '' then return 'same-phone'; end if;
  select user_id into v_owner from referral_codes where code = upper(p_code);
  if v_owner is null then return 'unknown-code'; end if;
  if v_owner = auth.uid() then return 'own-code'; end if;
  -- Inviting yourself from a second account on your own phone, or a phone that already joined.
  if exists (select 1 from referral_codes where user_id = v_owner and device_id = p_device)
     or exists (select 1 from referrals where device_id = p_device) then
    return 'same-phone';
  end if;
  insert into referrals (referred_id, referrer_id, code, device_id) values (auth.uid(), v_owner, upper(p_code), p_device)
  on conflict do nothing;
  if not found then return 'already-redeemed'; end if;
  return 'ok';
end $$;

-- Only invites from a phone count (older rows without one don't).
create or replace function public.my_referral_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from referrals where referrer_id = auth.uid() and device_id is not null;
$$;

-- 'available' once 3 phones joined with your code, 'used' after the free scan, else 'locked'.
create or replace function public.invite_scan_status()
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from invite_scans where user_id = auth.uid() and used_at is not null) then 'used'
    when (select count(*) from referrals where referrer_id = auth.uid() and device_id is not null) >= 3 then 'available'
    else 'locked' end;
$$;

create or replace function public.use_invite_scan()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if public.invite_scan_status() <> 'available' then return false; end if;
  insert into invite_scans (user_id, used_at) values (auth.uid(), now())
  on conflict (user_id) do update set used_at = now();
  return true;
end $$;

grant execute on function public.register_referral_code(text, text), public.redeem_referral(text, text),
  public.my_referral_count(), public.invite_scan_status(), public.use_invite_scan() to authenticated;
