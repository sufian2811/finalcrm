import type { HrEmployeeFormData, HrEmployeeRegion } from "@/lib/hr/employee-form";

export type HrEmployeeFormTab = "details" | "salary" | "documents";

export function parseOnboardingStep(value: string | undefined): HrEmployeeFormTab {
  if (value === "salary" || value === "documents") {
    return value;
  }
  return "details";
}

export function onboardingRedirectPath(
  region: HrEmployeeRegion,
  employeeId: string,
  step: HrEmployeeFormTab,
  type: "message" | "error",
  text: string,
): string {
  const params = new URLSearchParams();
  params.set("employeeId", employeeId);
  params.set("step", step);
  params.set(type, text);
  return `/hr/employees/new/${region}?${params.toString()}`;
}

export function hasEmployeeSalary(formData: HrEmployeeFormData | Record<string, unknown> | null | undefined) {
  if (!formData || typeof formData !== "object") return false;
  const salaryInfo = (formData as HrEmployeeFormData).salary_info;
  if (!salaryInfo?.basic_salary) return false;
  return Number(salaryInfo.basic_salary) > 0;
}
