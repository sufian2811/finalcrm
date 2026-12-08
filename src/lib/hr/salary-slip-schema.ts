import type { SupabaseClient } from "@supabase/supabase-js";

let cachedHasBonusColumns: boolean | null = null;
let cachedHasBonusModeColumns: boolean | null = null;

export async function hrSalarySlipHasBonusColumns(adminClient: SupabaseClient): Promise<boolean> {
  if (cachedHasBonusColumns !== null) {
    return cachedHasBonusColumns;
  }

  const { error } = await adminClient.from("hr_salary_slips").select("other_bonus").limit(1);
  cachedHasBonusColumns = !error?.message?.includes("other_bonus");
  return cachedHasBonusColumns;
}

export async function hrSalarySlipHasBonusModeColumns(adminClient: SupabaseClient): Promise<boolean> {
  if (cachedHasBonusModeColumns !== null) {
    return cachedHasBonusModeColumns;
  }

  const { error } = await adminClient.from("hr_salary_slips").select("other_bonus_mode").limit(1);
  cachedHasBonusModeColumns = !error?.message?.includes("other_bonus_mode");
  return cachedHasBonusModeColumns;
}
