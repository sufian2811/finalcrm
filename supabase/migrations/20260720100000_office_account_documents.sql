-- Private storage bucket for Pakistan office account transaction documents.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pak-account-documents',
  'pak-account-documents',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;
