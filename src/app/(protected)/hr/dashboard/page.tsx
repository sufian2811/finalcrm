import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddEmployeeButton } from "@/components/hr/add-employee-button";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { regionLabel } from "@/lib/hr/employee-form";
import {
  formatSalaryForRegion,
  salaryStatusLabel,
  summarizeHrSalaries,
  type SalaryRecordWithRegion,
} from "@/lib/hr/hr-salaries";
import { formatDisplayDate } from "@/lib/dates";

type HrDashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function HrDashboardPage({ searchParams }: HrDashboardPageProps) {
  const { profile } = await requireActiveStaffRole("hr");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const adminClient = createAdminClient();
  const [
    { count: totalEmployees },
    { count: pakistanCount },
    { count: uaeCount },
    { data: recentEmployees },
    { data: salariesRaw },
  ] = await Promise.all([
    adminClient.from("hr_employees").select("id", { count: "exact", head: true }),
    adminClient
      .from("hr_employees")
      .select("id", { count: "exact", head: true })
      .eq("employee_region", "pakistan"),
    adminClient
      .from("hr_employees")
      .select("id", { count: "exact", head: true })
      .eq("employee_region", "uae"),
    adminClient
      .from("hr_employees")
      .select("id,full_name,employee_region,department,designation,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    adminClient
      .from("salary_records")
      .select(
        "id,employee_name,hr_employee_id,amount,salary_status,period_label,due_date,notes,created_by,created_at,updated_at,hr_employees(employee_region)",
      )
      .order("created_at", { ascending: false })
      .returns<SalaryRecordWithRegion[]>(),
  ]);

  const salaries = salariesRaw ?? [];
  const salarySummary = summarizeHrSalaries(salaries);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl tracking-tight text-[#1A1A1A]">HR Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Employee onboarding, documents, and salary tracking for Pakistan and UAE staff.
          </p>
        </div>
        <AddEmployeeButton />
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Total Employees", value: totalEmployees ?? 0 },
          { label: "Pakistan", value: pakistanCount ?? 0 },
          { label: "UAE (Dubai)", value: uaeCount ?? 0 },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Salary Due (PKR)",
            value: formatSalaryForRegion("pakistan", salarySummary.duePakistan),
            hint: `${salarySummary.dueCount} due record(s) overall`,
          },
          {
            label: "Salary Due (AED)",
            value: formatSalaryForRegion("uae", salarySummary.dueUae),
          },
          {
            label: "Total Payroll (PKR)",
            value: formatSalaryForRegion("pakistan", salarySummary.totalPakistan),
            hint: "Due + ongoing",
          },
          {
            label: "Total Payroll (AED)",
            value: formatSalaryForRegion("uae", salarySummary.totalUae),
            hint: "Due + ongoing",
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
            {item.hint && <p className="mt-1 text-xs text-gray-500">{item.hint}</p>}
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Employee Salaries</CardTitle>
          <CardDescription>
            Salaries created when employees are added. Due and total payroll amounts are shown above.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {salaries.length === 0 && (
            <p className="text-sm text-gray-500">
              No salary records yet. Add an employee and fill in the Salary tab to create one.
            </p>
          )}
          {salaries.slice(0, 10).map((salary) => {
            const employeeRegion = salary.hr_employees?.employee_region ?? "pakistan";
            return (
              <div
                key={salary.id}
                className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3 text-sm"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    {salary.hr_employee_id ? (
                      <Link
                        href={`/hr/employees/${salary.hr_employee_id}`}
                        className="font-medium text-[#1A1A1A] hover:text-[#2A6478]"
                      >
                        {salary.employee_name}
                      </Link>
                    ) : (
                      <p className="font-medium text-[#1A1A1A]">{salary.employee_name}</p>
                    )}
                    <p className="mt-1 text-gray-600">
                      {formatSalaryForRegion(employeeRegion, Number(salary.amount))} •{" "}
                      <span className="capitalize">{salaryStatusLabel(salary.salary_status)}</span>
                      {salary.period_label ? ` • ${salary.period_label}` : ""}
                      {salary.due_date
                        ? ` • Due ${formatDisplayDate(salary.due_date)}`
                        : ""}
                    </p>
                  </div>
                  <span className="text-xs uppercase tracking-widest text-[#2A6478]">
                    {regionLabel(employeeRegion)}
                  </span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Add employees or view the full employee directory.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <AddEmployeeButton className="h-10 px-6" />
          <Link
            href="/hr/salary-slips"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-6 text-sm text-white hover:bg-[#1E4F63]"
          >
            Generate Salary Slips
          </Link>
          <Link
            href="/hr/employees"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-6 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            View All Employees
          </Link>
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Recent Employees</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(recentEmployees ?? []).length === 0 && (
            <p className="text-sm text-gray-500">No employees added yet. Use Add Employee to get started.</p>
          )}
          {(recentEmployees ?? []).map((employee) => (
            <Link
              key={employee.id}
              href={`/hr/employees/${employee.id}`}
              className="block rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-4 transition hover:border-[#2A6478]"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-[#1A1A1A]">{employee.full_name}</p>
                  <p className="text-sm text-gray-600">
                    {[employee.designation, employee.department].filter(Boolean).join(" • ") ||
                      "No designation set"}
                  </p>
                </div>
                <span className="text-xs uppercase tracking-widest text-[#2A6478]">
                  {employee.employee_region ? regionLabel(employee.employee_region) : "Unknown"}
                </span>
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Role</p>
            <p className="mt-1 font-medium capitalize">{profile.role}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Email</p>
            <p className="mt-1 font-medium break-all">{profile.email}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Status</p>
            <p className="mt-1 font-medium capitalize">{profile.status}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
