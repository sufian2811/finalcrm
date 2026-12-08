import Link from "next/link";
import { redirect } from "next/navigation";
import { HrEmployeeWizard } from "@/components/hr/hr-employee-wizard";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import {
  hasEmployeeSalary,
  parseOnboardingStep,
} from "@/lib/hr/employee-onboarding";
import { fetchEmployeeForOnboarding } from "@/lib/hr/employee-onboarding-queries";
import type { HrEmployeeRegion } from "@/lib/hr/employee-form";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseEmployeeIdParam(value: string | undefined) {
  if (!value || !UUID_PATTERN.test(value)) {
    return undefined;
  }
  return value;
}

type NewRegionEmployeePageProps = {
  region: HrEmployeeRegion;
  title: string;
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function renderNewRegionEmployeePage(
  { region, title }: NewRegionEmployeePageProps,
  searchParams: SearchParams,
) {
  await requireActiveStaffRole("hr");
  const params = await searchParams;
  const step = parseOnboardingStep(typeof params.step === "string" ? params.step : undefined);
  const employeeId = parseEmployeeIdParam(
    typeof params.employeeId === "string" ? params.employeeId : undefined,
  );
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  if ((step === "salary" || step === "documents") && !employeeId) {
    redirect(`/hr/employees/new/${region}?error=Save%20employee%20details%20first.`);
  }

  const employee = employeeId ? await fetchEmployeeForOnboarding(employeeId) : null;

  if (employeeId && !employee) {
    redirect(`/hr/employees/new/${region}?error=Employee%20not%20found.`);
  }

  if (employee && employee.employee_region !== region) {
    redirect(`/hr/employees/new/${region}?error=Employee%20region%20does%20not%20match.`);
  }

  if (step === "documents" && employee && !hasEmployeeSalary(employee.form_data)) {
    redirect(
      `/hr/employees/new/${region}?employeeId=${employeeId}&step=salary&error=Save%20salary%20before%20uploading%20documents.`,
    );
  }

  const salarySaved = employee ? hasEmployeeSalary(employee.form_data) : false;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/hr/employees/new" className="text-sm text-[#2A6478] hover:underline">
            ← Back to employee type
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{title}</h1>
        </div>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <HrEmployeeWizard
        region={region}
        step={step}
        employeeId={employeeId}
        hasSalary={salarySaved}
        salaryDefaults={employee?.form_data.salary_info}
      />
    </div>
  );
}
