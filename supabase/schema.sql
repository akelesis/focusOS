create table if not exists public.users (
  id uuid primary key,
  name text not null,
  email text not null unique,
  avatar text,
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  context text not null default '',
  color text not null default '#0041c8',
  icon text not null default 'FolderKanban',
  status text not null default 'active' check (status in ('active', 'archived', 'done')),
  created_at timestamptz not null default now()
);

alter table public.projects add column if not exists context text not null default '';

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  context text not null default '',
  priority integer not null default 2,
  estimated_minutes integer not null default 30 check (estimated_minutes > 0),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'done', 'paused')),
  scheduled_date date,
  created_at timestamptz not null default now()
);

alter table public.missions add column if not exists context text not null default '';
alter table public.missions add column if not exists scheduled_date date;

create table if not exists public.steps (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  title text not null,
  estimated_minutes integer not null default 15 check (estimated_minutes > 0 and estimated_minutes <= 30),
  step_order integer not null default 1,
  status text not null default 'pending' check (status in ('pending', 'running', 'done')),
  created_at timestamptz not null default now()
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  step_id uuid not null references public.steps(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration numeric not null default 0,
  interruptions integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.energy_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  energy text not null check (energy in ('excellent', 'good', 'average', 'exhausted')),
  available_minutes integer not null check (available_minutes > 0),
  unique (user_id, log_date)
);

create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  text text not null,
  processed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  title text not null,
  resource_type text not null default 'note' check (resource_type in ('note', 'link', 'image', 'audio', 'document')),
  content text not null default '',
  url text,
  created_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists missions_project_id_idx on public.missions(project_id);
create index if not exists steps_mission_id_idx on public.steps(mission_id);
create index if not exists focus_sessions_step_id_idx on public.focus_sessions(step_id);
create index if not exists inbox_user_processed_idx on public.inbox(user_id, processed);
create index if not exists missions_scheduled_date_idx on public.missions(scheduled_date);
create index if not exists resources_user_id_idx on public.resources(user_id);
create index if not exists resources_project_id_idx on public.resources(project_id);
create index if not exists resources_mission_id_idx on public.resources(mission_id);
