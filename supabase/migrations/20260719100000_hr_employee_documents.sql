-- HR employee offer letter and signed document tracking.

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'hr_employee_document_status' and n.nspname = 'public'
  ) then
    create type public.hr_employee_document_status as enum (
      'awaiting_signed_copy',
      'signed_complete'
    );
  end if;
end
$$;

alter table public.hr_employees
  add column if not exists offer_letter_path text,
  add column if not exists offer_letter_name text,
  add column if not exists signed_document_path text,
  add column if not exists signed_document_name text,
  add column if not exists document_status public.hr_employee_document_status not null default 'awaiting_signed_copy';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hr-employee-documents',
  'hr-employee-documents',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;
