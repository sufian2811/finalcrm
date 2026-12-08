import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { buildConstructionLedgerEntryPdf } from "@/lib/accounts/construction-ledger-pdf";
import {
  buildConstructionLedgerEntryPdfFilename,
  fetchConstructionLedgerEntryById,
  fetchConstructionProjectById,
} from "@/lib/accounts/construction-projects";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ projectId: string; entryId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("accounts");
  const { projectId, entryId } = await context.params;

  const project = await fetchConstructionProjectById(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const entry = await fetchConstructionLedgerEntryById(projectId, entryId);
  if (!entry) {
    return NextResponse.json({ error: "Ledger entry not found." }, { status: 404 });
  }

  try {
    const pdfBuffer = await buildConstructionLedgerEntryPdf(project, entry);
    const filename = buildConstructionLedgerEntryPdfFilename(entry);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Construction ledger entry PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate entry PDF." }, { status: 500 });
  }
}
