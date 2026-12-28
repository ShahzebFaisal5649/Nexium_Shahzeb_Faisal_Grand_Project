-- Tables for Resume Tailor. Every row belongs to one user and row level security enforces it.
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company text not null check (char_length(company) between 1 and 120),
  role text not null check (char_length(role) between 1 and 120),
  status text not null default 'saved' check (status in ('saved', 'applied', 'interview', 'offer', 'rejected')),
  match_score integer check (match_score between 0 and 100),
  resume_id uuid references public.resumes (id) on delete set null,
  job_description text not null default '' check (char_length(job_description) <= 12000),
  job_url text not null default '' check (job_url = '' or job_url ~* '^https?://'),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resumes_user_idx on public.resumes (user_id, updated_at desc);
create index if not exists applications_user_idx on public.applications (user_id, updated_at desc);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists resumes_touch on public.resumes;
create trigger resumes_touch before update on public.resumes
  for each row execute function public.touch_updated_at();
drop trigger if exists applications_touch on public.applications;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

alter table public.resumes enable row level security;
alter table public.applications enable row level security;

create policy "own resumes" on public.resumes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own applications" on public.applications for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (resume_id is null or exists (
      select 1 from public.resumes r where r.id = resume_id and r.user_id = (select auth.uid())
    ))
  );

grant select, insert, update, delete on public.resumes, public.applications to authenticated;
revoke all on public.resumes, public.applications from anon;
