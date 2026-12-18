-- App Store subscriptions for Baddies. Applied with `supabase db push` (or paste into SQL Editor → Run).
-- Rows are written only by the edge functions (service role) after Apple confirms the purchase.

create table if not exists public.subscriptions (
  original_transaction_id text primary key,          -- one row per App Store subscription
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  expires_at timestamptz,
  revoked_at timestamptz,                             -- refunded / revoked by Apple
  environment text not null default 'Production',     -- 'Production' or 'Sandbox'
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);

alter table public.subscriptions enable row level security;

-- Users can read their own subscriptions. There are no insert/update policies, so only the service role writes.
drop policy if exists "read own subscriptions" on public.subscriptions;
create policy "read own subscriptions" on public.subscriptions for select using (auth.uid() = user_id);

-- True if the signed-in user has an unexpired, unrevoked subscription.
create or replace function public.has_active_subscription()
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from subscriptions
    where user_id = auth.uid() and revoked_at is null and expires_at > now()
  );
$$;
