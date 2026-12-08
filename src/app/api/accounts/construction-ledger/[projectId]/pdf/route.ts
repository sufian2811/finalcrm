import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { buildConstructionProjectLedgerPdf } from "@/lib/accounts/construction-ledger-pdf";
import {
  buildConstructionProjectPdfFilename,
  fetchConstructionLedgerEntriesByProject,
  fetchConstructionProjectById,
  filterApprovedConstructionEntries,
} from "@/lib/accounts/construction-projects";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("accounts");
  const { projectId } = await context.params;

  const project = await fetchConstructionProjectById(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const entries = filterApprovedConstructionEntries(
    await fetchConstructionLedgerEntriesByProject(projectId),
  );

  try {
    const pdfBuffer = await buildConstructionProjectLedgerPdf(project, entries);
    const filename = buildConstructionProjectPdfFilename(project);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Construction ledger PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate ledger PDF." }, { status: 500 });
  }
}
