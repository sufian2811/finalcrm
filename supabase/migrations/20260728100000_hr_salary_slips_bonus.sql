-- Optional monthly bonus on HR salary slips.

alter table public.hr_salary_slips
  add column if not exists other_bonus numeric(14,2) not null default 0 check (other_bonus >= 0),
  add column if not exists other_bonus_label text;
