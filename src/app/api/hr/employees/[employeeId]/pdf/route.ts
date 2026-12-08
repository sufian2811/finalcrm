import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildHrEmployeePdf, buildHrEmployeePdfFilename } from "@/lib/hr/employee-pdf";
import type { HrEmployee } from "@/lib/auth/types";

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

  try {
    const pdfBuffer = await buildHrEmployeePdf(employee);
    const filename = buildHrEmployeePdfFilename(employee);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("HR employee PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate employee PDF." }, { status: 500 });
  }
}
