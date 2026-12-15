-- Fan Chant teams, campaigns, and chants.
-- The live garden currently stores these as files in the media bucket.
-- Run this when the garden should move into Postgres. It does not publish chants.

create table if not exists public.fan_chant_teams (
  id text primary key,
  name text not null,
  headline text not null default '',
  prompt text not null default '',
  primary_color text not null default '',
  secondary_color text not null default '',
  stadium_image text not null default '',
  jumbotron_image text not null default '',
  logo_image text not null default '',
  record_label text not null default 'Record your chant',
  sponsor_name text not null default '',
  sponsor_mark text not null default '',
  confirmation text not null default '',
  share_text text not null default 'Watch this chant',
  password_hash text,
  countdown_seconds integer not null default 3,
  record_seconds integer not null default 30,
  created_at timestamptz not null default now()
);

create table if not exists public.fan_chant_campaigns (
  id uuid primary key default gen_random_uuid(),
  team_id text not null references public.fan_chant_teams(id) on delete cascade,
  slug text not null,
  name text not null,
  prompt text not null default '',
  challenge text not null default '',
  record_seconds integer,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  unique (team_id, slug)
);

create table if not exists public.fan_chant_chants (
  id uuid primary key default gen_random_uuid(),
  team_id text not null references public.fan_chant_teams(id) on delete cascade,
  campaign_id uuid references public.fan_chant_campaigns(id) on delete set null,
  created_at timestamptz not null default now(),
  device_id text not null default '',
  fan_name text not null default '',
  email text not null default '',
  label text not null default '',
  mime_type text not null,
  forwards integer not null default 0,
  consent_text text not null default '',
  consent_at timestamptz not null default now(),
  marketing_consent boolean not null default false,
  visibility text not null default 'pending' check (visibility in ('pending', 'public', 'rejected', 'removed')),
  creative_status text not null default 'submitted',
  featured boolean not null default false,
  moderation_reason text not null default '',
  submission_id text not null default '',
  storage_path text not null default '',
  ready boolean not null default false
);

create table if not exists public.fan_chant_hearts (
  chant_id uuid not null references public.fan_chant_chants(id) on delete cascade,
  device_id text not null,
  created_at timestamptz not null default now(),
  primary key (chant_id, device_id)
);

create index if not exists fan_chant_chants_team_visibility
  on public.fan_chant_chants(team_id, visibility, created_at desc);

alter table public.fan_chant_teams enable row level security;
alter table public.fan_chant_campaigns enable row level security;
alter table public.fan_chant_chants enable row level security;
alter table public.fan_chant_hearts enable row level security;
