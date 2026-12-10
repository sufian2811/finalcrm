"use client";

import { useState } from "react";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { Input } from "@/components/ui/input";
import { generateSalarySlipAction } from "@/app/(protected)/hr/actions";
import { regionLabel } from "@/lib/hr/employee-form";
import { currentIsoMonth } from "@/lib/dates";

type SalarySlipEmployeeOption = {
  id: string;
  full_name: string;
  employee_region: "pakistan" | "uae" | null;
  company_employee_id: string | null;
  designation: string | null;
};

type GenerateSalarySlipFormProps = {
  employees: SalarySlipEmployeeOption[];
  defaultEmployeeId?: string;
  defaultPayPeriod?: string;
};

export function GenerateSalarySlipForm({
  employees,
  defaultEmployeeId,
  defaultPayPeriod,
}: GenerateSalarySlipFormProps) {
  const currentMonth = currentIsoMonth();
  const [bonusMode, setBonusMode] = useState<"amount" | "percent">("amount");

  return (
    <form action={generateSalarySlipAction} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Employee *</span>
          <select
            name="employee_id"
            required
            defaultValue={defaultEmployeeId ?? ""}
            className="h-10 w-full rounded-lg border border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm"
          >
            <option value="" disabled>
              Select employee
            </option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name}
                {employee.company_employee_id ? ` (${employee.company_employee_id})` : ""}
                {employee.employee_region ? ` — ${regionLabel(employee.employee_region)}` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Pay Period Month *</span>
          <Input
            name="pay_period_month"
            type="month"
            required
            defaultValue={defaultPayPeriod ?? currentMonth}
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Income Tax Deduction</span>
          <Input
            name="income_tax_deduction"
            type="number"
            min="0"
            step="0.01"
            defaultValue="0"
            placeholder="0"
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Other Deduction</span>
          <Input
            name="other_deduction"
            type="number"
            min="0"
            step="0.01"
            defaultValue="0"
            placeholder="0"
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Other Deduction Label</span>
          <Input
            name="other_deduction_label"
            placeholder="e.g. Advance, Loan, EOBI"
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>

        <div className="space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Bonus / Incentive</span>
          <input type="hidden" name="other_bonus_mode" value={bonusMode} />
          <div className="mt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBonusMode("amount")}
              className={`h-10 rounded-lg px-4 text-sm ${
                bonusMode === "amount"
                  ? "bg-[#2A6478] text-white"
                  : "border border-[#E0DDD9] text-[#1A1A1A] hover:bg-[#F4F1ED]"
              }`}
            >
              Amount
            </button>
            <button
              type="button"
              onClick={() => setBonusMode("percent")}
              className={`h-10 rounded-lg px-4 text-sm ${
                bonusMode === "percent"
                  ? "bg-[#2A6478] text-white"
                  : "border border-[#E0DDD9] text-[#1A1A1A] hover:bg-[#F4F1ED]"
              }`}
            >
              Percentage of basic
            </button>
          </div>
        </div>

        {bonusMode === "amount" ? (
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Bonus Amount</span>
            <Input
              name="other_bonus"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              placeholder="0"
              className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
            />
          </label>
        ) : (
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Bonus Percentage (%)</span>
            <Input
              name="other_bonus_percent"
              type="number"
              min="0"
              step="0.01"
              defaultValue="0"
              placeholder="e.g. 10"
              className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
            />
          </label>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Bonus Label</span>
          <Input
            name="other_bonus_label"
            placeholder="e.g. Performance bonus, Festival bonus"
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Notes (optional)</span>
          <Input
            name="notes"
            placeholder="Internal note — not shown on the slip"
            className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
          />
        </label>
      </div>

      <p className="text-sm text-gray-500">
        Basic salary, allowances, employee details, and bank information are pulled automatically
        from the employee record. Bonus can be a fixed amount or a percentage of basic salary.
      </p>

      <div className="flex justify-end border-t border-[#EAE7E2] pt-4">
        <AdminFormSubmitButton
          idleText="Generate Salary Slip PDF"
          pendingText="Generating..."
          className="h-11 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm px-8"
        />
      </div>
    </form>
  );
}
