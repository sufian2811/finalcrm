import { Input } from "@/components/ui/input";
import { HrField, HrSection } from "@/components/hr/hr-form-sections";
import type { HrEmployeeRegion } from "@/lib/hr/employee-form";

type EmployeeSalarySectionProps = {
  region: HrEmployeeRegion;
  defaults?: Record<string, string>;
};

export function EmployeeSalarySection({ region, defaults }: EmployeeSalarySectionProps) {
  const currencyLabel = region === "uae" ? "AED" : "PKR";

  return (
    <HrSection title={`Salary Information — ${currencyLabel}`}>
      <p className="mb-4 text-sm text-gray-500">
        Enter the employee monthly salary. The total is calculated from basic salary and allowances,
        then added to the HR dashboard as a due salary record.
      </p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <HrField
          label={`Basic Salary (${currencyLabel})`}
          name="basic_salary"
          type="number"
          placeholder="0.00"
          defaultValue={defaults?.basic_salary}
        />
        <HrField
          label={`Housing Allowance (${currencyLabel})`}
          name="housing_allowance"
          type="number"
          defaultValue={defaults?.housing_allowance}
        />
        <HrField
          label={`Transport Allowance (${currencyLabel})`}
          name="transport_allowance"
          type="number"
          defaultValue={defaults?.transport_allowance}
        />
        <HrField
          label={`Mobile Allowance (${currencyLabel})`}
          name="mobile_allowance"
          type="number"
          defaultValue={defaults?.mobile_allowance}
        />
        {region === "uae" && (
          <HrField
            label={`Other Allowances (${currencyLabel})`}
            name="other_allowances"
            type="number"
            defaultValue={defaults?.other_allowances}
          />
        )}
        {region === "pakistan" && (
          <>
            <HrField
              label="Commission Structure"
              name="commission_structure"
              defaultValue={defaults?.commission_structure}
            />
            <HrField label="Incentives" name="incentives" defaultValue={defaults?.incentives} />
            <HrField
              label="Other Benefits"
              name="other_benefits"
              className="md:col-span-2"
              defaultValue={defaults?.other_benefits}
            />
          </>
        )}
        <HrField
          label="Salary Period"
          name="salary_period"
          defaultValue={defaults?.salary_period || "Monthly"}
        />
        <HrField
          label="First Salary Due Date"
          name="salary_due_date"
          type="date"
          defaultValue={defaults?.salary_due_date}
        />
      </div>
      <label className="mt-3 block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Salary Notes</span>
        <Input
          name="salary_notes"
          placeholder="Optional notes for payroll"
          defaultValue={defaults?.salary_notes}
          className="h-10 rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
        />
      </label>
    </HrSection>
  );
}
