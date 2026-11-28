-- ScholarScout core schema: monitored sources, scholarships, yearly cycles,
-- a review queue for crawler output, and user reports of outdated info.

create table admins (
  user_id uuid primary key references auth.users on delete cascade
);

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- A page the crawler watches. One source can yield many scholarships (e.g. a university list page).
create table sources (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  label text not null,
  kind text not null default 'program' check (kind in ('program', 'university_list')),
  country text,
  content_hash text,
  last_checked_at timestamptz,
  last_changed_at timestamptz,
  fail_count int not null default 0,
  health text not null default 'ok' check (health in ('ok', 'blocked', 'dead'))
);

create table scholarships (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  provider text not null,
  host_country text not null,
  levels text[] not null check (levels <@ array['Master', 'PhD']),
  fields text[] not null default array['All'],
  funding text not null check (funding in ('full', 'partial')),
  coverage text[] not null default '{}',
  eligibility text[] not null default '{}',
  nationalities text not null default '',
  duration text not null default '',
  description text not null default '',
  apply_url text not null,
  source_id uuid references sources on delete set null,
  published boolean not null default true,
  last_verified_at timestamptz
);
create index on scholarships (host_country);
create index on scholarships using gin (levels);
create index on scholarships using gin (fields);

-- One row per intake year. Status (open / upcoming / closed / expected) is computed from these dates.
create table cycles (
  id uuid primary key default gen_random_uuid(),
  scholarship_id uuid not null references scholarships on delete cascade,
  intake_year int not null,
  opens_on date,
  deadline date,
  basis text not null default 'estimated' check (basis in ('confirmed', 'estimated')),
  evidence text, -- quote from the page that supports the dates
  unique (scholarship_id, intake_year)
);

-- Crawler output waiting for a human. payload holds proposed field values, confidence per field.
create table pending_changes (
  id uuid primary key default gen_random_uuid(),
  scholarship_id uuid references scholarships on delete cascade,
  source_id uuid references sources on delete cascade,
  payload jsonb not null,
  confidence jsonb not null default '{}',
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  scholarship_id uuid not null references scholarships on delete cascade,
  message text not null check (char_length(message) between 5 and 1000),
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);

alter table admins enable row level security;
alter table sources enable row level security;
alter table scholarships enable row level security;
alter table cycles enable row level security;
alter table pending_changes enable row level security;
alter table reports enable row level security;

-- Public site: read published scholarships and their cycles; file reports.
create policy "public reads published" on scholarships for select using (published or is_admin());
create policy "public reads cycles" on cycles for select
  using (exists (select 1 from scholarships s where s.id = scholarship_id and (s.published or is_admin())));
create policy "anyone files a report" on reports for insert with check (resolved = false);

-- Admins manage everything. The crawler uses the service role, which bypasses RLS.
create policy "admin all scholarships" on scholarships for all using (is_admin()) with check (is_admin());
create policy "admin all cycles" on cycles for all using (is_admin()) with check (is_admin());
create policy "admin all sources" on sources for all using (is_admin()) with check (is_admin());
create policy "admin all pending" on pending_changes for all using (is_admin()) with check (is_admin());
create policy "admin all reports" on reports for all using (is_admin()) with check (is_admin());
