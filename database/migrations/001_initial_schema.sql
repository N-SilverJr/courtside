-- CourtSide initial schema (Supabase Postgres)
-- Stores USER data only. Sports data stays with the providers and the API cache.
-- Run in the Supabase SQL editor or with `supabase db push`. Safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Provider identifiers we accept (mirror of shared/src/models.ts PROVIDER_IDS).
do $$ begin
  create type public.data_provider as enum ('espn', 'euroleague', 'thesportsdb', 'sportscore', 'balldontlie');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  avatar_url  text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Favourites. external_*_id is the CourtSide global id `${provider}:${scope}:${id}`.
-- display_name / image_url are a small snapshot so the list renders offline
-- or when a provider is down; they are refreshed by the client.
-- ---------------------------------------------------------------------------
create table if not exists public.favorite_teams (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  external_team_id  text not null check (char_length(external_team_id) between 3 and 120),
  provider          public.data_provider not null,
  display_name      text check (char_length(display_name) <= 120),
  image_url         text check (image_url is null or image_url ~ '^https://'),
  created_at        timestamptz not null default now(),
  unique (user_id, external_team_id)
);
create index if not exists favorite_teams_user_idx on public.favorite_teams (user_id);

create table if not exists public.favorite_players (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  external_player_id  text not null check (char_length(external_player_id) between 3 and 120),
  provider            public.data_provider not null,
  display_name        text check (char_length(display_name) <= 120),
  image_url           text check (image_url is null or image_url ~ '^https://'),
  created_at          timestamptz not null default now(),
  unique (user_id, external_player_id)
);
create index if not exists favorite_players_user_idx on public.favorite_players (user_id);

create table if not exists public.favorite_leagues (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  external_league_id  text not null check (char_length(external_league_id) between 2 and 120),
  provider            public.data_provider not null,
  display_name        text check (char_length(display_name) <= 120),
  created_at          timestamptz not null default now(),
  unique (user_id, external_league_id)
);
create index if not exists favorite_leagues_user_idx on public.favorite_leagues (user_id);

-- ---------------------------------------------------------------------------
-- Notification preferences
-- ---------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  notification_type  text not null check (notification_type in (
                       'game_starting_soon', 'game_started', 'halftime',
                       'final_score', 'favorite_team_result', 'favorite_player_performance')),
  enabled            boolean not null default true,
  updated_at         timestamptz not null default now(),
  unique (user_id, notification_type)
);
create index if not exists notification_preferences_user_idx on public.notification_preferences (user_id);
drop trigger if exists notification_preferences_updated_at on public.notification_preferences;
create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- User preferences (1 row per user)
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users (id) on delete cascade,
  timezone    text check (timezone is null or char_length(timezone) <= 64), -- IANA name; null = device timezone
  theme       text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  language    text not null default 'en' check (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  updated_at  timestamptz not null default now()
);
drop trigger if exists user_preferences_updated_at on public.user_preferences;
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create profile + preferences on sign-up
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, avatar_url)
  values (
    new.id,
    case when new.raw_user_meta_data ->> 'avatar_url' ~ '^https://'
         then new.raw_user_meta_data ->> 'avatar_url' end
  )
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security: every user can read and write only their own rows.
-- ---------------------------------------------------------------------------
alter table public.profiles                 enable row level security;
alter table public.favorite_teams           enable row level security;
alter table public.favorite_players         enable row level security;
alter table public.favorite_leagues         enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.user_preferences         enable row level security;

drop policy if exists "profiles: own row read" on public.profiles;
create policy "profiles: own row read"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles: own row update" on public.profiles;
create policy "profiles: own row update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['favorite_teams', 'favorite_players', 'favorite_leagues',
                           'notification_preferences', 'user_preferences']
  loop
    execute format('drop policy if exists "%1$s: own rows select" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: own rows insert" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: own rows update" on public.%1$I', t);
    execute format('drop policy if exists "%1$s: own rows delete" on public.%1$I', t);
    execute format('create policy "%1$s: own rows select" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: own rows insert" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: own rows update" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: own rows delete" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

commit;
