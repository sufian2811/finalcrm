-- Optional UAE transaction detail fields on account_transactions.

alter table public.account_transactions
  add column if not exists payment_mode public.payment_mode,
  add column if not exists emirate text,
  add column if not exists vendor_name text,
  add column if not exists reference_no text,
  add column if not exists vat_amount numeric(14, 2),
  add column if not exists notes text;

create index if not exists account_transactions_emirate_idx
  on public.account_transactions (emirate)
  where accounts_module = 'uae';
