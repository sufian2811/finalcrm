-- Extend account_transactions and add construction_ledger module.

alter table public.account_transactions
  add column if not exists account_name text;

create index if not exists account_transactions_account_name_idx
  on public.account_transactions (account_name);

create index if not exists account_transactions_reference_date_idx
  on public.account_transactions (reference_date desc);

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'construction_ledger_category' and n.nspname = 'public'
  ) then
    create type public.construction_ledger_category as enum (
      'material',
      'labor',
      'contractor',
      'machinery',
      'miscellaneous'
    );
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'payment_mode' and n.nspname = 'public'
  ) then
    create type public.payment_mode as enum ('cash', 'bank', 'cheque', 'online');
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'paid_status' and n.nspname = 'public'
  ) then
    create type public.paid_status as enum ('paid', 'partial', 'unpaid');
  end if;
end
$$;

create sequence if not exists public.construction_ledger_number_seq;

create table if not exists public.construction_ledger (
  id uuid primary key default gen_random_uuid(),
  ledger_number bigint not null default nextval('public.construction_ledger_number_seq') unique,
  project_name text not null,
  site_location text,
  ledger_date date not null default current_date,
  ledger_type public.account_transaction_type not null,
  category public.construction_ledger_category not null,
  sub_category text,
  amount numeric(14,2) not null check (amount > 0),
  payment_mode public.payment_mode not null,
  paid_status public.paid_status not null default 'unpaid',
  vendor_name text,
  contact_number text,
  reference_invoice_no text,
  description text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists construction_ledger_set_updated_at on public.construction_ledger;
create trigger construction_ledger_set_updated_at
before update on public.construction_ledger
for each row execute procedure public.set_updated_at();

create index if not exists construction_ledger_project_idx on public.construction_ledger (project_name);
create index if not exists construction_ledger_date_idx on public.construction_ledger (ledger_date desc);
create index if not exists construction_ledger_type_idx on public.construction_ledger (ledger_type);
create index if not exists construction_ledger_category_idx on public.construction_ledger (category);
create index if not exists construction_ledger_created_at_idx on public.construction_ledger (created_at desc);

alter table public.construction_ledger enable row level security;
