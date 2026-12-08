-- Link salary records to one ledger. New copies are posted as pending entries.

create table if not exists public.accounts_salary_ledger_settings (
  id boolean primary key default true check (id),
  project_id uuid references public.construction_projects(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.accounts_salary_ledger_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.salary_records
  add column if not exists ledger_project_id uuid references public.construction_projects(id) on delete set null,
  add column if not exists ledger_entry_id uuid references public.construction_ledger(id) on delete set null;

alter table public.accounts_salary_ledger_settings enable row level security;
