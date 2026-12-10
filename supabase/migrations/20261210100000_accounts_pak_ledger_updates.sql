-- Account Pak updates: ledger approval safety, payees for employee payments,
-- and HR name on salary records. Safe to run more than once.

-- 1. Every new ledger entry must wait for manager approval.
--    Adds the approval columns if 20260726100000 was never run. Entries without
--    a status become pending, so a manager reviews them.
alter table public.construction_ledger
  add column if not exists status public.approval_status not null default 'pending',
  add column if not exists approval_note text,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz;

alter table public.construction_ledger
  alter column status set default 'pending';

create index if not exists construction_ledger_status_idx
  on public.construction_ledger (status);

-- 2. Payees: the people (usually employees) a ledger payment is sent to.
create table if not exists public.ledger_payees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists ledger_payees_name_unique_idx
  on public.ledger_payees (lower(trim(name)));

alter table public.ledger_payees enable row level security;

alter table public.construction_ledger
  add column if not exists payee_name text;

create index if not exists construction_ledger_payee_name_idx
  on public.construction_ledger (payee_name);

-- 3. HR name on salary records (defaults to Raheel in the app).
alter table public.salary_records
  add column if not exists hr_name text;
