import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConstructionLedgerEntry } from "@/lib/auth/types";

const CONSTRUCTION_LEDGER_BASE_SELECT =
  "id,ledger_number,project_id,project_name,site_location,ledger_date,ledger_type,category,sub_category,amount,payment_mode,paid_status,vendor_name,contact_number,reference_invoice_no,description,document_path,document_name,created_by,created_at,updated_at";

export const LEDGER_APPROVAL_MIGRATION_MESSAGE =
  "Ledger entries must go to the manager for approval. Run the Account Pak SQL migration (20261210100000_accounts_pak_ledger_updates.sql) first.";

const CONSTRUCTION_LEDGER_APPROVAL_SELECT =
  "status,approval_note,approved_by,approved_at";

// Only a positive answer is cached: once a migration adds a column, the app
// starts using it without a restart, and a passing network error is not
// remembered as "column missing".
const knownColumns = new Set<string>();

/** True when `table.column` exists. Used so the app keeps working before a migration is run. */
export async function tableHasColumn(
  adminClient: SupabaseClient,
  table: string,
  column: string,
): Promise<boolean> {
  const key = `${table}.${column}`;
  if (knownColumns.has(key)) {
    return true;
  }

  const { error } = await adminClient.from(table).select(column).limit(1);
  if (!error) {
    knownColumns.add(key);
    return true;
  }
  return false;
}

export async function constructionLedgerHasApprovalColumns(
  adminClient: SupabaseClient,
): Promise<boolean> {
  return tableHasColumn(adminClient, "construction_ledger", "status");
}

export async function constructionLedgerHasPayeeColumn(
  adminClient: SupabaseClient,
): Promise<boolean> {
  return tableHasColumn(adminClient, "construction_ledger", "payee_name");
}

export async function getConstructionLedgerSelect(adminClient: SupabaseClient) {
  const [hasApproval, hasPayee] = await Promise.all([
    constructionLedgerHasApprovalColumns(adminClient),
    constructionLedgerHasPayeeColumn(adminClient),
  ]);
  return [
    CONSTRUCTION_LEDGER_BASE_SELECT,
    hasApproval ? CONSTRUCTION_LEDGER_APPROVAL_SELECT : null,
    hasPayee ? "payee_name" : null,
  ]
    .filter(Boolean)
    .join(",");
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
    payee_name: (row.payee_name as string | null | undefined) ?? null,
  };
}

export function invalidateConstructionLedgerSchemaCache() {
  knownColumns.clear();
}
