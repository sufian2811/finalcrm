import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConstructionLedgerEntry } from "@/lib/auth/types";

const CONSTRUCTION_LEDGER_BASE_SELECT =
  "id,ledger_number,project_id,project_name,site_location,ledger_date,ledger_type,category,sub_category,amount,payment_mode,paid_status,vendor_name,contact_number,reference_invoice_no,description,document_path,document_name,created_by,created_at,updated_at";

const CONSTRUCTION_LEDGER_APPROVAL_SELECT =
  "status,approval_note,approved_by,approved_at";

let cachedHasApprovalColumns: boolean | null = null;

export async function constructionLedgerHasApprovalColumns(
  adminClient: SupabaseClient,
): Promise<boolean> {
  if (cachedHasApprovalColumns !== null) {
    return cachedHasApprovalColumns;
  }

  const { error } = await adminClient.from("construction_ledger").select("status").limit(1);
  cachedHasApprovalColumns = !error?.message?.includes("status");
  return cachedHasApprovalColumns;
}

export async function getConstructionLedgerSelect(adminClient: SupabaseClient) {
  const hasApproval = await constructionLedgerHasApprovalColumns(adminClient);
  return hasApproval
    ? `${CONSTRUCTION_LEDGER_BASE_SELECT},${CONSTRUCTION_LEDGER_APPROVAL_SELECT}`
    : CONSTRUCTION_LEDGER_BASE_SELECT;
}

export function normalizeConstructionLedgerEntry(
  row: Record<string, unknown>,
): ConstructionLedgerEntry {
  return {
    ...(row as ConstructionLedgerEntry),
    status: (row.status as ConstructionLedgerEntry["status"] | undefined) ?? "pending",
    approval_note: (row.approval_note as string | null | undefined) ?? null,
    approved_by: (row.approved_by as string | null | undefined) ?? null,
    approved_at: (row.approved_at as string | null | undefined) ?? null,
  };
}

export function invalidateConstructionLedgerSchemaCache() {
  cachedHasApprovalColumns = null;
}
