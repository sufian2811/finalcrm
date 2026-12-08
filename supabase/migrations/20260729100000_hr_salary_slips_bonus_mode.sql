-- Bonus can be entered as a fixed amount or a percentage of basic salary.

alter table public.hr_salary_slips
  add column if not exists other_bonus_mode text not null default 'amount'
    check (other_bonus_mode in ('amount', 'percent')),
  add column if not exists other_bonus_percent numeric(8,2) not null default 0
    check (other_bonus_percent >= 0);
