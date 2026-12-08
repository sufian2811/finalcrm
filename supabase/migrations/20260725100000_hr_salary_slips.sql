-- Monthly HR salary slips with deduction overrides.

create table if not exists public.hr_salary_slips (
  id uuid primary key default gen_random_uuid(),
  hr_employee_id uuid not null references public.hr_employees(id) on delete cascade,
  pay_period_month date not null,
  income_tax_deduction numeric(14,2) not null default 0 check (income_tax_deduction >= 0),
  other_deduction numeric(14,2) not null default 0 check (other_deduction >= 0),
  other_deduction_label text,
  notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hr_employee_id, pay_period_month)
);

create index if not exists hr_salary_slips_employee_idx
  on public.hr_salary_slips (hr_employee_id);

create index if not exists hr_salary_slips_period_idx
  on public.hr_salary_slips (pay_period_month desc);

drop trigger if exists hr_salary_slips_set_updated_at on public.hr_salary_slips;
create trigger hr_salary_slips_set_updated_at
  before update on public.hr_salary_slips
  for each row execute function public.set_updated_at();
