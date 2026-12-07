-- CourtSide: table privileges for the Supabase Data API roles.
--
-- Some Supabase projects do not grant table privileges to API roles by
-- default. Without these grants, signed-in users get "permission denied"
-- before Row Level Security is even evaluated.
--
-- Signed-in users (`authenticated`) get exactly the operations their RLS
-- policies allow; RLS still limits every row to auth.uid() = user_id.
-- Anonymous visitors (`anon`) get nothing: guests keep favourites locally.
--
-- Safe to re-run.

begin;

grant usage on schema public to authenticated;

grant select, update                 on public.profiles                 to authenticated;
grant select, insert, update, delete on public.favorite_teams           to authenticated;
grant select, insert, update, delete on public.favorite_players         to authenticated;
grant select, insert, update, delete on public.favorite_leagues         to authenticated;
grant select, insert, update, delete on public.notification_preferences to authenticated;
grant select, insert, update, delete on public.user_preferences         to authenticated;

grant usage on type public.data_provider to authenticated;

-- Make sure no broader access exists for anonymous visitors.
revoke all on public.profiles, public.favorite_teams, public.favorite_players,
              public.favorite_leagues, public.notification_preferences,
              public.user_preferences from anon;

commit;
