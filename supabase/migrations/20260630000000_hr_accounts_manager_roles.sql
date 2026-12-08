-- Extend roles and add HR / Accounts / Manager module tables.

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = 'hr'
  ) then
    alter type public.app_role add value 'hr';
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = 'accounts'
  ) then
    alter type public.app_role add value 'accounts';
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = 'manager'
  ) then
    alter type public.app_role add value 'manager';
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'account_transaction_type' and n.nspname = 'public'
  ) then
    create type public.account_transaction_type as enum ('expense', 'income');
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'approval_status' and n.nspname = 'public'
  ) then
    create type public.approval_status as enum ('pending', 'approved', 'rejected');
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'salary_status' and n.nspname = 'public'
  ) then
    create type public.salary_status as enum ('due', 'ongoing', 'paid');
  end if;
end
$$;

create table if not exists public.hr_company_form (
  id boolean primary key default true check (id = true),
  form_title text not null default 'Employee Onboarding Form',
  form_fields jsonb not null default '[
    {"key":"full_name","label":"Full Name","required":true},
    {"key":"email","label":"Email","required":false},
    {"key":"phone","label":"Phone","required":true},
    {"key":"department","label":"Department","required":false},
    {"key":"position","label":"Position","required":false},
    {"key":"join_date","label":"Join Date","required":false},
    {"key":"cnic","label":"CNIC / ID","required":false}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.hr_company_form (id)
values (true)
on conflict (id) do nothing;

create table if not exists public.hr_employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  department text,
  position text,
  join_date date,
  cnic text,
  notes text,
  custom_fields jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.account_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type public.account_transaction_type not null,
  amount numeric(14,2) not null check (amount > 0),
  description text not null,
  category text,
  reference_date date not null default current_date,
  status public.approval_status not null default 'pending',
  approval_note text,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.salary_records (
  id uuid primary key default gen_random_uuid(),
  employee_name text not null,
  hr_employee_id uuid references public.hr_employees(id) on delete set null,
  amount numeric(14,2) not null check (amount > 0),
  salary_status public.salary_status not null default 'due',
  period_label text,
  due_date date,
  notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists hr_employees_set_updated_at on public.hr_employees;
create trigger hr_employees_set_updated_at
before update on public.hr_employees
for each row execute procedure public.set_updated_at();

drop trigger if exists account_transactions_set_updated_at on public.account_transactions;
create trigger account_transactions_set_updated_at
before update on public.account_transactions
for each row execute procedure public.set_updated_at();

drop trigger if exists salary_records_set_updated_at on public.salary_records;
create trigger salary_records_set_updated_at
before update on public.salary_records
for each row execute procedure public.set_updated_at();

create index if not exists hr_employees_created_at_idx on public.hr_employees (created_at desc);
create index if not exists account_transactions_status_idx on public.account_transactions (status);
create index if not exists account_transactions_type_idx on public.account_transactions (transaction_type);
create index if not exists salary_records_status_idx on public.salary_records (salary_status);

alter table public.hr_company_form enable row level security;
alter table public.hr_employees enable row level security;
alter table public.account_transactions enable row level security;
alter table public.salary_records enable row level security;
