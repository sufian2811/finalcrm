import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { regionLabel } from "@/lib/hr/employee-form";
import {
  buildRegionSalaryStatementFilename,
  buildRegionSalaryStatementPdf,
} from "@/lib/hr/salary-statement-pdf";
import type { HrEmployee, HrEmployeeRegion, HrSalarySlip } from "@/lib/auth/types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ region: string }>;
};

function parseRegion(value: string): HrEmployeeRegion | null {
  if (value === "pakistan" || value === "uae") {
    return value;
  }
  return null;
}

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("hr");
  const { region: regionParam } = await context.params;
  const region = parseRegion(regionParam);

  if (!region) {
    return NextResponse.json({ error: "Invalid region." }, { status: 400 });
  }

  const adminClient = createAdminClient();
  const { data: employees } = await adminClient
    .from("hr_employees")
    .select("*")
    .eq("employee_region", region)
    .order("full_name", { ascending: true })
    .returns<HrEmployee[]>();

  if (!employees?.length) {
    return NextResponse.json(
      { error: `No ${regionLabel(region)} employees found.` },
      { status: 404 },
    );
  }

  const employeeIds = employees.map((employee) => employee.id);
  const { data: slips } = await adminClient
    .from("hr_salary_slips")
    .select("*")
    .in("hr_employee_id", employeeIds)
    .order("pay_period_month", { ascending: false })
    .returns<HrSalarySlip[]>();

  if (!slips?.length) {
    return NextResponse.json(
      { error: `No salary slips found for ${regionLabel(region)} employees.` },
      { status: 404 },
    );
  }

  const slipsByEmployee = new Map<string, HrSalarySlip[]>();
  for (const slip of slips) {
    const existing = slipsByEmployee.get(slip.hr_employee_id) ?? [];
    existing.push(slip);
    slipsByEmployee.set(slip.hr_employee_id, existing);
  }

  const entries = employees
    .map((employee) => ({
      employee,
      slips: slipsByEmployee.get(employee.id) ?? [],
    }))
    .filter((entry) => entry.slips.length > 0);

  try {
    const pdfBuffer = await buildRegionSalaryStatementPdf(region, entries);
    const filename = buildRegionSalaryStatementFilename(region);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Region salary statement PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate salary statement." }, { status: 500 });
  }
}
