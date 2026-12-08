-- Onboarding documents uploaded when creating an employee (CNIC, passport, etc.).

create table if not exists public.hr_employee_documents (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.hr_employees(id) on delete cascade,
  document_type text not null,
  document_label text not null,
  file_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists hr_employee_documents_employee_id_idx
  on public.hr_employee_documents (employee_id);

create index if not exists hr_employee_documents_document_type_idx
  on public.hr_employee_documents (employee_id, document_type);

alter table public.hr_employee_documents enable row level security;
