-- SONORA public website — initial schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  bio text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  guest_key_hash text,
  title text not null,
  artist text not null default 'Unknown artist',
  album text, genre text, language text,
  duration_sec int,
  audio_key text not null,
  cover_key text,
  file_name text, file_size bigint, mime_type text,
  visibility text not null default 'private' check (visibility in ('public','private')),
  downloads_allowed boolean not null default true,
  status text not null default 'pending' check (status in ('pending','ready','hidden','removed')),
  source text not null default 'upload' check (source in ('upload','licensed')),
  licence text, licence_url text, external_url text,
  uploader_name text not null default 'Guest',
  uploader_handle text not null default 'guest',
  play_count bigint not null default 0,
  download_count bigint not null default 0,
  like_count bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists tracks_public_idx on public.tracks (visibility, status, created_at desc);
create index if not exists tracks_owner_idx on public.tracks (owner_id);
create index if not exists tracks_handle_idx on public.tracks (uploader_handle);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
create table if not exists public.playlist_tracks (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  position int not null default 0,
  added_at timestamptz not null default now(),
  primary key (playlist_id, track_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  key text not null, action text not null, day date not null, count int not null default 0,
  primary key (key, action, day)
);

-- Auto-create a profile when a user signs up (display name + handle come from sign-up metadata).
create or replace function public.handle_new_user() returns trigger as $$
declare base_handle text; final_handle text; n int := 0;
begin
  base_handle := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'handle', split_part(new.email,'@',1)), '[^a-z0-9_]', '', 'g'));
  if length(base_handle) < 3 then base_handle := 'listener' || substr(new.id::text, 1, 6); end if;
  final_handle := substr(base_handle, 1, 30);
  while exists (select 1 from public.profiles where handle = final_handle) loop
    n := n + 1; final_handle := substr(base_handle, 1, 26) || '_' || n;
  end loop;
  insert into public.profiles (id, display_name, handle)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), 'SONORA listener'), final_handle)
  on conflict (id) do nothing;
  return new;
end; $$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security: the app API uses the service role and enforces rules server-side;
-- these policies additionally protect any direct client access with the anon key.
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.likes enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.reports enable row level security;
alter table public.rate_limits enable row level security;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

drop policy if exists "public tracks readable" on public.tracks;
create policy "public tracks readable" on public.tracks for select
  using ((visibility = 'public' and status = 'ready') or owner_id = auth.uid());

drop policy if exists "own likes" on public.likes;
create policy "own likes" on public.likes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own playlists" on public.playlists;
create policy "own playlists" on public.playlists for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "own playlist tracks" on public.playlist_tracks;
create policy "own playlist tracks" on public.playlist_tracks for all
  using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid()));
-- reports and rate_limits: no direct client access (API/service-role only).

-- After Shivam signs up on the live site, make him admin (replace the handle):
-- update public.profiles set role = 'admin' where handle = 'clutchy_fx';
