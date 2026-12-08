import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAccountStatementPdfFilename } from "@/lib/accounts/account-pdf-config";
import { buildAccountStatementPdf } from "@/lib/accounts/accounts-statement-pdf";
import {
  UAE_TRANSACTION_SELECT,
  resolveUaeStatementDateRange,
  type UaeStatementPeriod,
} from "@/lib/accounts/uae-transactions";
import { getManagerModuleConfig } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction } from "@/lib/auth/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  await requireActiveStaffRole("manager");

  const url = new URL(request.url);
  const moduleParam = url.searchParams.get("module");
  const config = getManagerModuleConfig(moduleParam ?? undefined);
  if (!config) {
    return NextResponse.json({ error: "A valid accounts module is required." }, { status: 400 });
  }

  const periodParam = url.searchParams.get("period");
  const period: UaeStatementPeriod =
    periodParam === "week" || periodParam === "month" || periodParam === "custom"
      ? periodParam
      : "week";
  const dateFrom = url.searchParams.get("date_from") ?? undefined;
  const dateTo = url.searchParams.get("date_to") ?? undefined;
  const typeFilter = url.searchParams.get("type") ?? "all";
  const statusFilter = url.searchParams.get("status") ?? "all";

  const range = resolveUaeStatementDateRange({ period, dateFrom, dateTo });
  if (!range) {
    return NextResponse.json(
      { error: "A valid date range is required for custom statement download." },
      { status: 400 },
    );
  }

  const adminClient = createAdminClient();
  let query = adminClient
    .from("account_transactions")
    .select(UAE_TRANSACTION_SELECT)
    .eq("accounts_module", config.accountsModule)
    .gte("reference_date", range.dateFrom)
    .lte("reference_date", range.dateTo)
    .order("reference_date", { ascending: true })
    .order("created_at", { ascending: true });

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

  try {
    const pdfBuffer = await buildAccountStatementPdf(transactionsRaw ?? [], range, config);
    const filename = buildAccountStatementPdfFilename(range.dateFrom, range.dateTo, config);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (pdfError) {
    console.error("Manager statement PDF generation failed:", pdfError);
    return NextResponse.json({ error: "Unable to generate statement PDF." }, { status: 500 });
  }
}
