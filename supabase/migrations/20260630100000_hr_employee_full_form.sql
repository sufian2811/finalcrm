-- Extend hr_employees for Pakistan / UAE full onboarding forms.

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'hr_employee_region' and n.nspname = 'public'
  ) then
    create type public.hr_employee_region as enum ('pakistan', 'uae');
  end if;
end
$$;

alter table public.hr_employees
  add column if not exists employee_region public.hr_employee_region,
  add column if not exists company_employee_id text,
  add column if not exists designation text,
  add column if not exists form_data jsonb not null default '{}'::jsonb;

create index if not exists hr_employees_region_idx on public.hr_employees (employee_region);
