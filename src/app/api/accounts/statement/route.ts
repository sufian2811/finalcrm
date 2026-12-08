import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import {
  resolveOfficeStatementDateRange,
  type OfficeStatementPeriod,
} from "@/lib/accounts/office-transactions";
import {
  buildUnifiedOfficeStatementCsv,
  buildUnifiedOfficeStatementFilename,
  buildUnifiedOfficeStatementPdf,
} from "@/lib/accounts/unified-office-statement-export";
import {
  fetchUnifiedOfficeTransactions,
  type UnifiedOfficeTransactionFilters,
} from "@/lib/accounts/unified-office-transactions";
import { buildProfileDisplayMap } from "@/lib/auth/profile-lookup";

export const runtime = "nodejs";

export async function GET(request: Request) {
  await requireActiveStaffRole("accounts");

  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period");
  const period: OfficeStatementPeriod =
    periodParam === "week" ||
    periodParam === "month" ||
    periodParam === "custom" ||
    periodParam === "filtered"
      ? periodParam
      : "week";
  const dateFrom = url.searchParams.get("date_from") ?? undefined;
  const dateTo = url.searchParams.get("date_to") ?? undefined;
  const typeFilter = url.searchParams.get("type") ?? "all";
  const statusFilter = url.searchParams.get("status") ?? "all";
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";

  const range = resolveOfficeStatementDateRange({ period, dateFrom, dateTo });
  if (!range) {
    return NextResponse.json(
      { error: "A valid date range is required for custom statement download." },
      { status: 400 },
    );
  }

  const filters: UnifiedOfficeTransactionFilters = {
    type: typeFilter === "income" || typeFilter === "expense" ? typeFilter : "all",
    status:
      statusFilter === "pending" || statusFilter === "approved" || statusFilter === "rejected"
        ? statusFilter
        : "all",
    dateFrom: range.dateFrom || undefined,
    dateTo: range.dateTo || undefined,
  };

  const rows = await fetchUnifiedOfficeTransactions(filters);

  if (format === "pdf") {
    try {
      const pdfBuffer = await buildUnifiedOfficeStatementPdf(rows, range);
      const filename = buildUnifiedOfficeStatementFilename(range, "pdf");

      return new NextResponse(new Uint8Array(pdfBuffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    } catch (pdfError) {
      console.error("Office statement PDF generation failed:", pdfError);
      return NextResponse.json({ error: "Unable to generate statement PDF." }, { status: 500 });
    }
  }

  const creatorLabels = await buildProfileDisplayMap(rows.map((row) => row.createdBy ?? ""));
  const csv = buildUnifiedOfficeStatementCsv(rows, range, creatorLabels);
  const filename = buildUnifiedOfficeStatementFilename(range, "csv");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
