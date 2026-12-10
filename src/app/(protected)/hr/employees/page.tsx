import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { HrDocumentStatusBadge } from "@/components/hr/hr-document-status-badge";
import { AddEmployeeButton } from "@/components/hr/add-employee-button";
import { deleteEmployeeAction } from "@/app/(protected)/hr/actions";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { regionLabel } from "@/lib/hr/employee-form";
import type { HrEmployee } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type HrEmployeesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function HrEmployeesPage({ searchParams }: HrEmployeesPageProps) {
  await requireActiveStaffRole("hr");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;
  const regionFilter =
    typeof params.region === "string" && ["all", "pakistan", "uae"].includes(params.region)
      ? params.region
      : "all";

  const adminClient = createAdminClient();
  let query = adminClient
    .from("hr_employees")
    .select(
      "id,full_name,email,phone,department,position,designation,join_date,cnic,employee_region,company_employee_id,offer_letter_path,signed_document_path,document_status,created_at",
    )
    .order("created_at", { ascending: false });

  if (regionFilter !== "all") {
    query = query.eq("employee_region", regionFilter);
  }

  const { data: employeesRaw } = await query.returns<HrEmployee[]>();
  const employees = employeesRaw ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Employees</h1>
          <p className="mt-1 text-sm text-gray-500">
            All Pakistan and UAE employee records ({employees.length}).
          </p>
        </div>
        <AddEmployeeButton />
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <form action="/hr/employees" method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-60">
              <p className="mb-1.5 text-xs uppercase tracking-widest text-gray-500">Region</p>
              <div className="relative">
                <select
                  name="region"
                  defaultValue={regionFilter}
                  className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm"
                >
                  <option value="all">All regions</option>
                  <option value="pakistan">Pakistan</option>
                  <option value="uae">UAE (Dubai)</option>
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
                  ▾
                </span>
              </div>
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg border border-[#E0DDD9] px-5 text-sm hover:bg-[#F4F1ED]"
            >
              Apply
            </button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Employee Directory</CardTitle>
          <CardDescription>Click a record to view the full onboarding form details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {employees.length === 0 && (
            <p className="text-sm text-gray-500">No employees found for this filter.</p>
          )}
          {employees.map((employee) => (
            <div
              key={employee.id}
              className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/hr/employees/${employee.id}`}
                      className="text-lg font-medium text-[#1A1A1A] hover:text-[#2A6478]"
                    >
                      {employee.full_name}
                    </Link>
                    <span className="rounded-full bg-[#2A6478]/10 px-2.5 py-0.5 text-xs font-medium text-[#2A6478]">
                      {employee.employee_region ? regionLabel(employee.employee_region) : "Legacy"}
                    </span>
                  </div>
                  <div className="mt-2 max-w-md">
                    <HrDocumentStatusBadge employee={employee} />
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    {[employee.designation ?? employee.position, employee.department]
                      .filter(Boolean)
                      .join(" • ") || "No designation set"}
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1 text-sm text-gray-600 md:grid-cols-2">
                    {employee.company_employee_id && (
                      <span>Employee ID: {employee.company_employee_id}</span>
                    )}
                    {employee.email && <span>Email: {employee.email}</span>}
                    {employee.phone && <span>Phone: {employee.phone}</span>}
                    {employee.join_date && (
                      <span>Joining: {formatDisplayDate(employee.join_date)}</span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-gray-400">
                    Added {new Date(employee.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/hr/employees/${employee.id}/pdf`}
                    className="inline-flex h-9 items-center rounded-lg border border-[#E0DDD9] px-4 text-sm hover:bg-white"
                  >
                    Download PDF
                  </a>
                  <Link
                    href={`/hr/employees/${employee.id}`}
                    className="inline-flex h-9 items-center rounded-lg border border-[#E0DDD9] px-4 text-sm hover:bg-white"
                  >
                    View details
                  </Link>
                  <form action={deleteEmployeeAction}>
                    <input type="hidden" name="employeeId" value={employee.id} />
                    <AdminFormSubmitButton
                      idleText="Delete"
                      pendingText="Deleting..."
                      variant="outline"
                      className="h-9 rounded-lg border-[#2A6478] text-[#2A6478] hover:bg-[#FDF2F0] text-sm"
                    />
                  </form>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
