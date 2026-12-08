-- Mandatory supporting documents for construction ledger entries.

alter table public.construction_ledger
  add column if not exists document_path text,
  add column if not exists document_name text;
