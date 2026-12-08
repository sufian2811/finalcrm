-- Manager approval workflow for construction ledger entries.

alter table public.construction_ledger
  add column if not exists status public.approval_status not null default 'pending',
  add column if not exists approval_note text,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz;

-- Existing records were entered before approval was required.
update public.construction_ledger
set status = 'approved'
where status = 'pending';

create index if not exists construction_ledger_status_idx
  on public.construction_ledger (status);

create index if not exists construction_ledger_status_created_at_idx
  on public.construction_ledger (status, created_at desc);
