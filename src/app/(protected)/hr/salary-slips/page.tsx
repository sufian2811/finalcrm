import Link from "next/link";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GenerateSalarySlipForm } from "@/components/hr/generate-salary-slip-form";
import { SalarySlipAutoDownload } from "@/components/hr/salary-slip-auto-download";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { regionLabel } from "@/lib/hr/employee-form";
import { formatSalarySlipPeriod } from "@/lib/hr/salary-slip-calculations";
import type { HrEmployeeFormData, HrSalarySlipWithEmployee } from "@/lib/auth/types";

type SalarySlipsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SalarySlipsPage({ searchParams }: SalarySlipsPageProps) {
  await requireActiveStaffRole("hr");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;
  const preselectedEmployeeId =
    typeof params.employeeId === "string" ? params.employeeId : undefined;

  const adminClient = createAdminClient();
  const [{ data: employeesRaw }, { data: slipsRaw }] = await Promise.all([
    adminClient
      .from("hr_employees")
      .select("id,full_name,employee_region,company_employee_id,designation,form_data")
      .order("full_name", { ascending: true }),
    adminClient
      .from("hr_salary_slips")
      .select(
        "*, hr_employees(id,full_name,employee_region,company_employee_id)",
      )
      .order("pay_period_month", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<HrSalarySlipWithEmployee[]>(),
  ]);

  const employees = (employeesRaw ?? []).filter((employee) => {
    const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
    const basicSalary = Number(formData.salary_info?.basic_salary ?? 0);
    return basicSalary > 0;
  });

  const slips = slipsRaw ?? [];

  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <SalarySlipAutoDownload />
      </Suspense>

      <div>
        <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Salary Slips</h1>
        <p className="mt-1 text-sm text-gray-500">
          Generate monthly salary slip PDFs. Employee and salary details are filled automatically —
          enter bonus or deductions as needed.
        </p>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Generate Monthly Salary Slip</CardTitle>
          <CardDescription>
            Select an employee and pay period, add bonus or deductions, then download the PDF slip.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {employees.length === 0 ? (
            <p className="text-sm text-gray-500">
              No employees with salary details yet. Complete employee onboarding with the Salary
              step first.
            </p>
          ) : (
            <GenerateSalarySlipForm
              employees={employees.map((employee) => ({
                id: employee.id,
                full_name: employee.full_name,
                employee_region: employee.employee_region,
                company_employee_id: employee.company_employee_id,
                designation: employee.designation,
              }))}
              defaultEmployeeId={preselectedEmployeeId}
            />
          )}
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Regional Salary Statements</CardTitle>
          <CardDescription>
            Download a combined PDF statement of all generated salary slips for every employee in a
            region.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <a
            href="/api/hr/salary-statement/pakistan/pdf"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            Download {regionLabel("pakistan")} Statement
          </a>
          <a
            href="/api/hr/salary-statement/uae/pdf"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            Download {regionLabel("uae")} Statement
          </a>
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Generated Slips</CardTitle>
          <CardDescription>Previously generated salary slips for download.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {slips.length === 0 && (
            <p className="text-sm text-gray-500">No salary slips generated yet.</p>
          )}
          {slips.map((slip) => {
            const employee = slip.hr_employees;
            const totalDeductions =
              Number(slip.income_tax_deduction) + Number(slip.other_deduction);
            const bonus = Number(slip.other_bonus ?? 0);
            const bonusPercent = Number(slip.other_bonus_percent ?? 0);
            const bonusText =
              bonus > 0
                ? slip.other_bonus_mode === "percent" && bonusPercent > 0
                  ? `Bonus: ${bonus.toLocaleString()} (${bonusPercent}% of basic)`
                  : `Bonus: ${bonus.toLocaleString()}`
                : "";
            const adjustmentParts = [
              bonusText,
              totalDeductions > 0 ? `Deductions: ${totalDeductions.toLocaleString()}` : "",
            ].filter(Boolean);

            return (
              <div
                key={slip.id}
                className="flex flex-col gap-3 rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  {employee ? (
                    <Link
                      href={`/hr/employees/${employee.id}`}
                      className="font-medium text-[#1A1A1A] hover:text-[#2A6478]"
                    >
                      {employee.full_name}
                    </Link>
                  ) : (
                    <p className="font-medium text-[#1A1A1A]">Unknown employee</p>
                  )}
                  <p className="mt-1 text-sm text-gray-600">
                    {formatSalarySlipPeriod(slip.pay_period_month)}
                    {adjustmentParts.length > 0
                      ? ` • ${adjustmentParts.join(" • ")}`
                      : " • No bonus or deductions"}
                    {employee?.employee_region
                      ? ` • ${regionLabel(employee.employee_region)}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Generated {new Date(slip.created_at).toLocaleString()}
                  </p>
                </div>
                <a
                  href={`/api/hr/salary-slips/${slip.id}/pdf`}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
                >
                  Download PDF
                </a>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
