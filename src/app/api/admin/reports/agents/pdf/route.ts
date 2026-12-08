import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { loadAgentReportData, type AgentReportClient } from "@/lib/reports/agent-report-data";
import { buildAgentReportFilename, buildAgentReportPdf } from "@/lib/reports/agent-report-pdf";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A full export covers every assigned lead, so allow well past the default limit.
export const maxDuration = 60;

export async function GET(request: Request) {
  await requireAdmin();

  const url = new URL(request.url);
  const agentEmails = (url.searchParams.get("agents") ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
  const includeLeadRegister = url.searchParams.get("detail") !== "summary";

  try {
    // The Supabase client exposes the chainable surface AgentReportClient
    // describes; its generated generics are too wide to match structurally.
    const client = createAdminClient() as unknown as AgentReportClient;
    const data = await loadAgentReportData(client, {
      agentEmails,
      includeLeadRegister,
    });
    const pdfBuffer = await buildAgentReportPdf(data);
    const filename = buildAgentReportFilename(data);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Agent report PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate the agent report PDF." }, { status: 500 });
  }
}
