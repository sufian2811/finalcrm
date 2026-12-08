-- Construction projects as separate ledgers with linked entries.

create table if not exists public.construction_projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  site_location text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists construction_projects_name_unique_idx
  on public.construction_projects (lower(trim(project_name)));

drop trigger if exists construction_projects_set_updated_at on public.construction_projects;
create trigger construction_projects_set_updated_at
before update on public.construction_projects
for each row execute procedure public.set_updated_at();

create index if not exists construction_projects_created_at_idx
  on public.construction_projects (created_at desc);

alter table public.construction_ledger
  add column if not exists project_id uuid references public.construction_projects(id) on delete cascade;

create index if not exists construction_ledger_project_id_idx
  on public.construction_ledger (project_id);

-- Backfill projects from existing ledger rows.
insert into public.construction_projects (project_name, site_location, created_by)
select distinct on (lower(trim(project_name)))
  trim(project_name),
  nullif(trim(site_location), ''),
  created_by
from public.construction_ledger
where project_name is not null
  and trim(project_name) <> ''
  and not exists (
    select 1
    from public.construction_projects cp
    where lower(trim(cp.project_name)) = lower(trim(construction_ledger.project_name))
  )
order by lower(trim(project_name)), created_at asc;

update public.construction_ledger cl
set project_id = cp.id
from public.construction_projects cp
where cl.project_id is null
  and lower(trim(cl.project_name)) = lower(trim(cp.project_name));

alter table public.construction_projects enable row level security;
