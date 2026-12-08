import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildEmployeeSalaryStatementFilename,
  buildEmployeeSalaryStatementPdf,
} from "@/lib/hr/salary-statement-pdf";
import type { HrEmployee, HrSalarySlip } from "@/lib/auth/types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ employeeId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("hr");
  const { employeeId } = await context.params;

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("*")
    .eq("id", employeeId)
    .maybeSingle<HrEmployee>();

  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  const { data: slips } = await adminClient
    .from("hr_salary_slips")
    .select("*")
    .eq("hr_employee_id", employeeId)
    .order("pay_period_month", { ascending: false })
    .returns<HrSalarySlip[]>();

  if (!slips?.length) {
    return NextResponse.json(
      { error: "No salary slips found for this employee." },
      { status: 404 },
    );
  }

  try {
    const pdfBuffer = await buildEmployeeSalaryStatementPdf(employee, slips);
    const filename = buildEmployeeSalaryStatementFilename(employee);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Employee salary statement PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate salary statement." }, { status: 500 });
  }
}
