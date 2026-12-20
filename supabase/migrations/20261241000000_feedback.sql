-- Feedback: problems and suggestions sent from Settings → Report a problem / Suggest a feature.
-- kind tells them apart: filter by kind = 'bug' or kind = 'suggestion'.
-- Anyone signed in can send; nobody reads them back through the API.
-- Read them in the Supabase dashboard (Table Editor → feedback) or with the SQL editor.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text,
  kind text not null check (kind in ('bug', 'suggestion', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  app_version text,
  device text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists feedback_created on public.feedback (created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "send own feedback" on public.feedback;
create policy "send own feedback" on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and resolved_at is null);
