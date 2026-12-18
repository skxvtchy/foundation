-- Supabase grants new functions to `anon` by default; these are for signed-in accounts only.
revoke execute on function public.join_waitlist(text) from anon;
revoke execute on function public.my_waitlist_status() from anon;
revoke execute on function public.save_onboarding(jsonb) from anon;
