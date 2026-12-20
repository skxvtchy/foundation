-- The live profiles table is missing these columns (search, comments and followers select them).
alter table public.profiles
  add column if not exists display_name text check (display_name is null or length(display_name) between 1 and 40),
  add column if not exists avatar_url text check (avatar_url is null or avatar_url ~ '^https://');
