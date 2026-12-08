import {
  computeMonthlySalaryTotal,
  parseSalaryAmount,
  regionLabel,
} from "@/lib/hr/employee-form";
import type { HrEmployee, HrEmployeeFormData, HrEmployeeRegion, HrSalarySlip } from "@/lib/auth/types";

export type SalarySlipBonusMode = "amount" | "percent";

export type SalarySlipAmounts = {
  basicSalary: number;
  allowances: number;
  otherBonus: number;
  otherBonusLabel: string;
  grossSalary: number;
  incomeTax: number;
  otherDeduction: number;
  otherDeductionLabel: string;
  totalDeductions: number;
  netPay: number;
};

export function resolveBonusAmount(
  basicSalary: number,
  mode: SalarySlipBonusMode,
  amount: number,
  percent: number,
) {
  if (mode === "percent") {
    return Math.round(((basicSalary * percent) / 100) * 100) / 100;
  }
  return Math.round(amount * 100) / 100;
}

export function formatBonusSlipLabel(
  label: string | null | undefined,
  mode?: SalarySlipBonusMode | string | null,
  percent?: number | null,
) {
  const base = label?.trim() || "Bonus / Incentive";
  if (mode === "percent" && Number(percent) > 0) {
    return `${base} (${Number(percent)}% of basic)`;
  }
  return base;
}

export type SalarySlipSummaryRow = {
  slipId: string;
  payPeriodMonth: string;
  payPeriodLabel: string;
  employeeName: string;
  employeeNo: string;
  amounts: SalarySlipAmounts;
};

export function formatSlipAmount(value: number) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatSalarySlipPeriod(monthValue: string) {
  const date = new Date(`${monthValue}T00:00:00`);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function companyForSalarySlipRegion(region: HrEmployeeRegion | null | undefined) {
  return region === "uae"
    ? { name: "Searock Real Estate", location: "Dubai, UAE" }
    : { name: "TAMANNA LABS PAKISTAN", location: "Bahria Town Lahore, Pakistan" };
}

export function currencyCodeForRegion(region: HrEmployeeRegion | null | undefined) {
  return region === "uae" ? "AED" : "PKR";
}

export function computeSlipAmounts(employee: HrEmployee, slip: HrSalarySlip): SalarySlipAmounts {
  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const salaryInfo = formData.salary_info ?? {};

  const basicSalary = parseSalaryAmount(salaryInfo.basic_salary ?? "0");
  const allowances =
    parseSalaryAmount(salaryInfo.housing_allowance ?? "0") +
    parseSalaryAmount(salaryInfo.transport_allowance ?? "0") +
    parseSalaryAmount(salaryInfo.mobile_allowance ?? "0") +
    parseSalaryAmount(salaryInfo.other_allowances ?? "0");

  const bonusMode = slip.other_bonus_mode === "percent" ? "percent" : "amount";
  const otherBonus = Number(slip.other_bonus) || 0;
  const baseGross = basicSalary + allowances || computeMonthlySalaryTotal(salaryInfo);
  const grossSalary = baseGross + otherBonus;
  const incomeTax = Number(slip.income_tax_deduction) || 0;
  const otherDeduction = Number(slip.other_deduction) || 0;
  const totalDeductions = incomeTax + otherDeduction;
  const netPay = Math.max(grossSalary - totalDeductions, 0);

  return {
    basicSalary,
    allowances,
    otherBonus,
    otherBonusLabel: formatBonusSlipLabel(
      slip.other_bonus_label,
      bonusMode,
      slip.other_bonus_percent,
    ),
    grossSalary,
    incomeTax,
    otherDeduction,
    otherDeductionLabel: slip.other_deduction_label?.trim() || "Other Deductions",
    totalDeductions,
    netPay,
  };
}

export function buildSlipSummaryRow(
  employee: HrEmployee,
  slip: HrSalarySlip,
): SalarySlipSummaryRow {
  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const employeeInfo = formData.employee_info ?? {};

  return {
    slipId: slip.id,
    payPeriodMonth: slip.pay_period_month,
    payPeriodLabel: formatSalarySlipPeriod(slip.pay_period_month),
    employeeName: employee.full_name,
    employeeNo: employeeInfo.employee_id || employee.company_employee_id || "—",
    amounts: computeSlipAmounts(employee, slip),
  };
}

export function summarizeSlipRows(rows: SalarySlipSummaryRow[]) {
  return rows.reduce(
    (totals, row) => ({
      basicSalary: totals.basicSalary + row.amounts.basicSalary,
      allowances: totals.allowances + row.amounts.allowances,
      otherBonus: totals.otherBonus + row.amounts.otherBonus,
      grossSalary: totals.grossSalary + row.amounts.grossSalary,
      totalDeductions: totals.totalDeductions + row.amounts.totalDeductions,
      netPay: totals.netPay + row.amounts.netPay,
      count: totals.count + 1,
    }),
    {
      basicSalary: 0,
      allowances: 0,
      otherBonus: 0,
      grossSalary: 0,
      totalDeductions: 0,
      netPay: 0,
      count: 0,
    },
  );
}

export function regionStatementTitle(region: HrEmployeeRegion) {
  return `${regionLabel(region)} Salary Statement`;
}
