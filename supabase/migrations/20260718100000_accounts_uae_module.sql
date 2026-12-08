-- Accounts UAE role, transaction document fields, and storage bucket.

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = 'accounts_uae'
  ) then
    alter type public.app_role add value 'accounts_uae';
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'accounts_module' and n.nspname = 'public'
  ) then
    create type public.accounts_module as enum ('office', 'uae');
  end if;
end
$$;

alter table public.account_transactions
  add column if not exists accounts_module public.accounts_module not null default 'office',
  add column if not exists document_path text,
  add column if not exists document_name text;

create index if not exists account_transactions_module_idx
  on public.account_transactions (accounts_module);

create index if not exists account_transactions_module_status_idx
  on public.account_transactions (accounts_module, status);

-- Private bucket for UAE income/expense slips (access via signed URLs from server).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'uae-account-documents',
  'uae-account-documents',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;
