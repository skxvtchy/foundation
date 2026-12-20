-- Billing grace period (3 days, set in App Store Connect) and fuller subscription tracking.
--
-- expires_at stays the real paid-through date. While Apple retries a failed renewal, the user
-- keeps access until grace_period_expires_at. access_until is whichever is later, and is what
-- every access check uses.

alter table public.subscriptions
  add column if not exists status text
    check (status in ('active', 'grace_period', 'billing_retry', 'expired', 'revoked')),
  add column if not exists grace_period_expires_at timestamptz,
  add column if not exists auto_renew boolean,                 -- false = user turned off renewal
  add column if not exists auto_renew_product_id text,         -- plan it renews into (up/downgrades)
  add column if not exists purchased_at timestamptz,           -- this period's purchase/renewal
  add column if not exists original_purchased_at timestamptz,  -- first ever purchase
  add column if not exists in_trial boolean not null default false,
  add column if not exists price numeric,                      -- in currency units, e.g. 9.99
  add column if not exists currency text,
  add column if not exists last_event text,                    -- last App Store notification, e.g. DID_RENEW
  add column if not exists last_event_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

alter table public.subscriptions
  add column if not exists access_until timestamptz
    generated always as (greatest(expires_at, grace_period_expires_at)) stored;

create index if not exists subscriptions_status_idx on public.subscriptions (status);

-- Every change Apple tells us about, newest last. Written only by the edge functions.
create table if not exists public.subscription_events (
  id bigint generated always as identity primary key,
  notification_uuid text unique,                       -- Apple's id; makes retried deliveries no-ops
  original_transaction_id text not null,
  user_id uuid references auth.users (id) on delete cascade,
  event text not null,                                 -- notificationType, or VERIFY for app checks
  subtype text,
  product_id text,
  status text,
  expires_at timestamptz,
  grace_period_expires_at timestamptz,
  environment text,
  created_at timestamptz not null default now()
);

create index if not exists subscription_events_tx_idx on public.subscription_events (original_transaction_id, created_at);
create index if not exists subscription_events_user_idx on public.subscription_events (user_id, created_at);

alter table public.subscription_events enable row level security;
drop policy if exists "read own subscription events" on public.subscription_events;
create policy "read own subscription events" on public.subscription_events for select using (auth.uid() = user_id);

-- Active = not revoked, and paid through or still inside the billing grace period.
create or replace function public.has_active_subscription()
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from subscriptions
    where user_id = auth.uid() and revoked_at is null and access_until > now()
  );
$$;
