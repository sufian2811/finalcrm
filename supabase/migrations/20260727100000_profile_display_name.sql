-- Staff display names for audit trails (e.g. "Created by A").

alter table public.profiles
  add column if not exists display_name text;

create index if not exists profiles_display_name_idx
  on public.profiles (display_name)
  where display_name is not null;
