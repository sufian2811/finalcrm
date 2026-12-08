-- UAE projects with per-project income/expense transactions.

create table if not exists public.uae_projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  site_location text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uae_projects_name_unique_idx
  on public.uae_projects (lower(trim(project_name)));

drop trigger if exists uae_projects_set_updated_at on public.uae_projects;
create trigger uae_projects_set_updated_at
before update on public.uae_projects
for each row execute procedure public.set_updated_at();

create index if not exists uae_projects_created_at_idx
  on public.uae_projects (created_at desc);

alter table public.account_transactions
  add column if not exists uae_project_id uuid references public.uae_projects(id) on delete cascade;

create index if not exists account_transactions_uae_project_id_idx
  on public.account_transactions (uae_project_id)
  where uae_project_id is not null;

alter table public.uae_projects enable row level security;
