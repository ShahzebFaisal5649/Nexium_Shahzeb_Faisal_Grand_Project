export const SCHEMA_VERSION = 3;

export const SCHEMA = [
  "create schema if not exists resume_tailor",
  "create table if not exists resume_tailor.meta (id int primary key, version int not null)",
  `create table if not exists resume_tailor.users (
    id uuid primary key,
    email text not null unique,
    name text not null,
    headline text not null default '',
    password_hash text not null,
    recovery_hash text,
    notices_seen_at timestamptz,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists resume_tailor.sessions (
    token_hash text primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    expires_at timestamptz not null
  )`,
  `create table if not exists resume_tailor.rate_limits (
    key text primary key,
    count int not null,
    reset_at timestamptz not null
  )`,
  `create table if not exists resume_tailor.resumes (
    id uuid primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    title text not null,
    content text not null,
    kind text not null default 'base' check (kind in ('base', 'tailored')),
    base_id uuid references resume_tailor.resumes(id) on delete set null,
    role text not null default '',
    company text not null default '',
    job_description text not null default '',
    score_before int,
    score_after int,
    template text not null default 'classic',
    is_primary boolean not null default false,
    share_token text unique,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  "create index if not exists resumes_user on resume_tailor.resumes (user_id)",
  `create table if not exists resume_tailor.resume_versions (
    id uuid primary key,
    resume_id uuid not null references resume_tailor.resumes(id) on delete cascade,
    title text not null,
    content text not null,
    created_at timestamptz not null default clock_timestamp()
  )`,
  "create index if not exists versions_resume on resume_tailor.resume_versions (resume_id)",
  `create table if not exists resume_tailor.applications (
    id uuid primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    company text not null,
    role text not null,
    status text not null check (status in ('saved', 'applied', 'interview', 'offer', 'rejected')),
    match_score int check (match_score between 0 and 100),
    resume_id uuid references resume_tailor.resumes(id) on delete set null,
    job_description text not null default '',
    job_url text not null default '' check (job_url = '' or job_url ~* '^https?://'),
    location text not null default '',
    salary text not null default '',
    contact text not null default '',
    notes text not null default '',
    applied_on date,
    follow_up_on date,
    interview_at timestamptz,
    prep jsonb not null default '{}',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  "create index if not exists applications_user on resume_tailor.applications (user_id)",
  `create table if not exists resume_tailor.application_events (
    id uuid primary key,
    application_id uuid not null references resume_tailor.applications(id) on delete cascade,
    kind text not null,
    text text not null,
    created_at timestamptz not null default clock_timestamp()
  )`,
  "create index if not exists events_application on resume_tailor.application_events (application_id)",
  `create table if not exists resume_tailor.letters (
    id uuid primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    application_id uuid references resume_tailor.applications(id) on delete set null,
    title text not null,
    content text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  "create index if not exists letters_user on resume_tailor.letters (user_id)",
  // Version 2: planner tasks, the achievement bank and a weekly goal. Safe to run over version 1.
  "alter table resume_tailor.users add column if not exists weekly_goal int not null default 5",
  `create table if not exists resume_tailor.tasks (
    id uuid primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    application_id uuid references resume_tailor.applications(id) on delete cascade,
    title text not null,
    due_on date,
    done boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  "create index if not exists tasks_user on resume_tailor.tasks (user_id)",
  `create table if not exists resume_tailor.bullets (
    id uuid primary key,
    user_id uuid not null references resume_tailor.users(id) on delete cascade,
    text text not null,
    tag text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  "create index if not exists bullets_user on resume_tailor.bullets (user_id)",
  // Version 3: offer terms, and share links that can expire and are counted. Additive only.
  "alter table resume_tailor.applications add column if not exists offer jsonb",
  "alter table resume_tailor.resumes add column if not exists share_expires_at timestamptz",
  "alter table resume_tailor.resumes add column if not exists share_views int not null default 0",
  "alter table resume_tailor.resumes add column if not exists share_viewed_at timestamptz",
];
