import { NextResponse } from "next/server";
import { ACCOUNT_TRANSACTION_SELECT } from "@/lib/accounts/constants";
import {
  buildAllAccountsHistoryPdf,
  buildAllAccountsHistoryPdfFilename,
  type AllAccountsHistoryFilters,
} from "@/lib/manager/all-accounts-history-pdf";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import type { AccountTransaction } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function parseFilters(url: URL): AllAccountsHistoryFilters {
  const statusParam = url.searchParams.get("status") ?? "all";
  const typeParam = url.searchParams.get("type") ?? "all";
  const moduleParam = url.searchParams.get("module") ?? "all";

  return {
    status: ["all", "pending", "approved", "rejected"].includes(statusParam) ? statusParam : "all",
    type: ["all", "income", "expense"].includes(typeParam) ? typeParam : "all",
    dateFrom: url.searchParams.get("date_from")?.trim() ?? "",
    dateTo: url.searchParams.get("date_to")?.trim() ?? "",
    account: url.searchParams.get("account")?.trim() ?? "",
    module: ["all", "office", "uae"].includes(moduleParam) ? moduleParam : "all",
  };
}

export async function GET(request: Request) {
  await requireActiveStaffRole("manager");

  const filters = parseFilters(new URL(request.url));
  const adminClient = createAdminClient();

  let query = adminClient
    .from("account_transactions")
    .select(ACCOUNT_TRANSACTION_SELECT)
    .order("reference_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.type !== "all") query = query.eq("transaction_type", filters.type);
  if (filters.dateFrom) query = query.gte("reference_date", filters.dateFrom);
  if (filters.dateTo) query = query.lte("reference_date", filters.dateTo);
  if (filters.account) query = query.ilike("account_name", `%${filters.account}%`);
  if (filters.module !== "all") query = query.eq("accounts_module", filters.module);

  const { data: transactionsRaw, error } = await query.returns<AccountTransaction[]>();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  try {
    const transactions = transactionsRaw ?? [];
    const pdfBuffer = await buildAllAccountsHistoryPdf(transactions, filters);
    const filename = buildAllAccountsHistoryPdfFilename(filters);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (pdfError) {
    console.error("All accounts history PDF generation failed:", pdfError);
    return NextResponse.json({ error: "Unable to generate accounts history PDF." }, { status: 500 });
  }
}
