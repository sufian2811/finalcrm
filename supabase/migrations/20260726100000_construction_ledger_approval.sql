-- Manager approval workflow for construction ledger entries.
--
-- Safe to run more than once: entries that existed before approval was
-- introduced are marked approved only when the status column is first added.
-- (Re-running the old version of this file approved every pending entry.)

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'construction_ledger'
      and column_name = 'status'
  ) then
    alter table public.construction_ledger
      add column status public.approval_status not null default 'pending';

    -- Existing records were entered before approval was required.
    update public.construction_ledger
    set status = 'approved';
  end if;
end
$$;

alter table public.construction_ledger
  add column if not exists approval_note text,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz;

create index if not exists construction_ledger_status_idx
  on public.construction_ledger (status);

create index if not exists construction_ledger_status_created_at_idx
  on public.construction_ledger (status, created_at desc);
