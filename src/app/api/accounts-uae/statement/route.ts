import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildUaeStatementPdf,
  buildUaeStatementPdfFilename,
} from "@/lib/accounts/uae-statement-pdf";
import {
  UAE_TRANSACTION_SELECT,
  buildUaeStatementCsv,
  buildUaeStatementFilename,
  resolveUaeStatementDateRange,
  type UaeStatementPeriod,
} from "@/lib/accounts/uae-transactions";
import {
  buildAllProjectsExpenseStatementFilename,
  buildUaeProjectStatementFilename,
  buildUaeProjectNameMap,
  fetchUaeProjectById,
  fetchUaeProjects,
} from "@/lib/accounts/uae-projects";
import type { AccountTransaction } from "@/lib/auth/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  await requireActiveStaffRole("accounts_uae");

  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period");
  const period: UaeStatementPeriod =
    periodParam === "week" || periodParam === "month" || periodParam === "custom"
      ? periodParam
      : "week";
  const dateFrom = url.searchParams.get("date_from") ?? undefined;
  const dateTo = url.searchParams.get("date_to") ?? undefined;
  const typeFilter = url.searchParams.get("type") ?? "all";
  const statusFilter = url.searchParams.get("status") ?? "all";
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";

  const projectId = url.searchParams.get("project_id") ?? undefined;
  const scope = url.searchParams.get("scope") ?? undefined;

  const range = resolveUaeStatementDateRange({ period, dateFrom, dateTo });
  if (!range) {
    return NextResponse.json(
      { error: "A valid date range is required for custom statement download." },
      { status: 400 },
    );
  }

  let projectName: string | undefined;
  let projectNames: Record<string, string> | undefined;
  const isAllProjectsScope = scope === "all_projects";

  if (projectId) {
    const project = await fetchUaeProjectById(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    projectName = project.project_name;
  } else if (isAllProjectsScope) {
    const projects = await fetchUaeProjects();
    projectNames = buildUaeProjectNameMap(projects);
    projectName = "All Projects Expenses";
  }

  const adminClient = createAdminClient();
  let query = adminClient
    .from("account_transactions")
    .select(UAE_TRANSACTION_SELECT)
    .eq("accounts_module", "uae")
    .gte("reference_date", range.dateFrom)
    .lte("reference_date", range.dateTo)
    .order("reference_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (projectId) {
    query = query.eq("uae_project_id", projectId);
  } else if (isAllProjectsScope) {
    query = query.not("uae_project_id", "is", null);
  } else {
    query = query.is("uae_project_id", null);
  }

  if (typeFilter !== "all" && (typeFilter === "income" || typeFilter === "expense")) {
    query = query.eq("transaction_type", typeFilter);
  }
  if (statusFilter !== "all" && ["pending", "approved", "rejected"].includes(statusFilter)) {
    query = query.eq("status", statusFilter);
  }

  const { data: transactionsRaw, error } = await query.returns<AccountTransaction[]>();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const transactions = transactionsRaw ?? [];

  if (format === "pdf") {
    try {
      const pdfSubtitle = isAllProjectsScope
        ? "Accounts UAE • All Projects Expenses Statement"
        : projectName;
      const pdfBuffer = await buildUaeStatementPdf(transactions, range, { projectName: pdfSubtitle });
      const filename = isAllProjectsScope
        ? buildAllProjectsExpenseStatementFilename(range.dateFrom, range.dateTo, "pdf")
        : projectName && projectId
          ? buildUaeProjectStatementFilename(projectName, range.dateFrom, range.dateTo, "pdf")
          : buildUaeStatementPdfFilename(range.dateFrom, range.dateTo);

      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    } catch (pdfError) {
      console.error("UAE statement PDF generation failed:", pdfError);
      return NextResponse.json({ error: "Unable to generate statement PDF." }, { status: 500 });
    }
  }

  const csv = buildUaeStatementCsv(transactions, range, {
    projectName: projectId ? projectName : undefined,
    statementTitle: isAllProjectsScope
      ? "Accounts UAE • All Projects Expenses Statement"
      : undefined,
    includeProjectColumn: isAllProjectsScope,
    projectNames,
  });
  const filename = isAllProjectsScope
    ? buildAllProjectsExpenseStatementFilename(range.dateFrom, range.dateTo, "csv")
    : projectName && projectId
      ? buildUaeProjectStatementFilename(projectName, range.dateFrom, range.dateTo, "csv")
      : buildUaeStatementFilename(range.dateFrom, range.dateTo);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
