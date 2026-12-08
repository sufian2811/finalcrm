import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { HrEmployeeFormData, HrEmployeeRegion } from "@/lib/hr/employee-form";

export type HrEmployeeOnboardingRecord = {
  id: string;
  employee_region: HrEmployeeRegion;
  full_name: string;
  form_data: HrEmployeeFormData;
  offer_letter_path: string | null;
};

export async function fetchEmployeeForOnboarding(
  employeeId: string,
): Promise<HrEmployeeOnboardingRecord | null> {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("hr_employees")
    .select("id, employee_region, full_name, form_data, offer_letter_path")
    .eq("id", employeeId)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    employee_region: data.employee_region as HrEmployeeRegion,
    full_name: data.full_name,
    form_data: (data.form_data ?? {}) as HrEmployeeFormData,
    offer_letter_path: data.offer_letter_path,
  };
}
