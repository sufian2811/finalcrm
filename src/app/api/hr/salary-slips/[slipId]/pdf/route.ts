import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildSalarySlipPdf,
  buildSalarySlipPdfFilename,
} from "@/lib/hr/salary-slip-pdf";
import type { HrEmployee, HrSalarySlip } from "@/lib/auth/types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slipId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("hr");
  const { slipId } = await context.params;

  const adminClient = createAdminClient();
  const { data: slip } = await adminClient
    .from("hr_salary_slips")
    .select("*")
    .eq("id", slipId)
    .maybeSingle<HrSalarySlip>();

  if (!slip) {
    return NextResponse.json({ error: "Salary slip not found." }, { status: 404 });
  }

  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("*")
    .eq("id", slip.hr_employee_id)
    .maybeSingle<HrEmployee>();

  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  try {
    const pdfBuffer = await buildSalarySlipPdf({ employee, slip });
    const filename = buildSalarySlipPdfFilename(employee, slip);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Salary slip PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate salary slip PDF." }, { status: 500 });
  }
}
