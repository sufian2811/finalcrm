import type { HrEmployeeRegion } from "@/lib/hr/employee-form";
import { formatCurrency, formatUaeCurrency } from "@/lib/accounts/constants";
import type { SalaryRecord, SalaryStatus } from "@/lib/auth/types";

export type SalaryRecordWithRegion = SalaryRecord & {
  hr_employees: { employee_region: HrEmployeeRegion | null } | null;
};

export function formatSalaryForRegion(region: HrEmployeeRegion | null | undefined, amount: number) {
  return region === "uae" ? formatUaeCurrency(amount) : formatCurrency(amount);
}

export function summarizeHrSalaries(records: SalaryRecordWithRegion[]) {
  const initial = {
    duePakistan: 0,
    dueUae: 0,
    ongoingPakistan: 0,
    ongoingUae: 0,
    totalPakistan: 0,
    totalUae: 0,
    dueCount: 0,
    recordCount: records.length,
  };

  for (const record of records) {
    const region = record.hr_employees?.employee_region ?? "pakistan";
    const amount = Number(record.amount);

    if (record.salary_status === "due") {
      initial.dueCount += 1;
      if (region === "uae") {
        initial.dueUae += amount;
      } else {
        initial.duePakistan += amount;
      }
    }

    if (record.salary_status === "ongoing") {
      if (region === "uae") {
        initial.ongoingUae += amount;
      } else {
        initial.ongoingPakistan += amount;
      }
    }

    if (record.salary_status === "due" || record.salary_status === "ongoing") {
      if (region === "uae") {
        initial.totalUae += amount;
      } else {
        initial.totalPakistan += amount;
      }
    }
  }

  return initial;
}

export function salaryStatusLabel(status: SalaryStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
