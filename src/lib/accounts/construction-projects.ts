import type { ConstructionLedgerEntry, ConstructionProject } from "@/lib/auth/types";
import {
  constructionLedgerHasApprovalColumns,
  getConstructionLedgerSelect,
  normalizeConstructionLedgerEntry,
} from "@/lib/accounts/construction-ledger-schema";
import { createAdminClient } from "@/lib/supabase/admin";

/** @deprecated Prefer getConstructionLedgerSelect() for schema-safe queries */
export const CONSTRUCTION_LEDGER_SELECT =
  "id,ledger_number,project_id,project_name,site_location,ledger_date,ledger_type,category,sub_category,amount,payment_mode,paid_status,vendor_name,contact_number,reference_invoice_no,description,document_path,document_name,status,approval_note,approved_by,approved_at,created_by,created_at,updated_at";

export const CONSTRUCTION_PROJECT_SELECT =
  "id,project_name,site_location,created_by,created_at,updated_at";

async function fetchConstructionLedgerRows(
  buildQuery: (
    adminClient: ReturnType<typeof createAdminClient>,
    select: string,
  ) => Promise<{ data: unknown }>,
) {
  const adminClient = createAdminClient();
  const select = await getConstructionLedgerSelect(adminClient);
  const { data } = await buildQuery(adminClient, select);
  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  return rows.map(normalizeConstructionLedgerEntry);
}

export async function fetchConstructionProjects() {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("construction_projects")
    .select(CONSTRUCTION_PROJECT_SELECT)
    .order("project_name", { ascending: true })
    .returns<ConstructionProject[]>();

  return data ?? [];
}

export async function fetchConstructionProjectById(projectId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("construction_projects")
    .select(CONSTRUCTION_PROJECT_SELECT)
    .eq("id", projectId)
    .maybeSingle<ConstructionProject>();

  return data;
}

export async function fetchConstructionLedgerEntriesByProject(projectId: string) {
  return fetchConstructionLedgerRows(async (adminClient, select) => {
    const { data } = await adminClient
      .from("construction_ledger")
      .select(select)
      .eq("project_id", projectId)
      .order("ledger_date", { ascending: false })
      .order("created_at", { ascending: false });
    return { data };
  });
}

export async function fetchConstructionLedgerEntryById(projectId: string, entryId: string) {
  const adminClient = createAdminClient();
  const select = await getConstructionLedgerSelect(adminClient);
  const { data } = await adminClient
    .from("construction_ledger")
    .select(select)
    .eq("id", entryId)
    .eq("project_id", projectId)
    .maybeSingle<Record<string, unknown>>();

  return data ? normalizeConstructionLedgerEntry(data) : null;
}

export async function fetchConstructionLedgerEntriesForProjects() {
  return fetchConstructionLedgerRows(async (adminClient, select) => {
    const { data } = await adminClient
      .from("construction_ledger")
      .select(select)
      .not("project_id", "is", null);
    return { data };
  });
}

export async function fetchAllConstructionLedgerEntries() {
  return fetchConstructionLedgerRows(async (adminClient, select) => {
    const { data } = await adminClient.from("construction_ledger").select(select);
    return { data };
  });
}

export function formatConstructionLedgerReference(ledgerNumber: number) {
  return `CL-${String(ledgerNumber).padStart(5, "0")}`;
}

export function filterApprovedConstructionEntries(entries: ConstructionLedgerEntry[]) {
  return entries.filter((entry) => entry.status === "approved");
}

export async function fetchPendingConstructionLedgerEntries() {
  const adminClient = createAdminClient();
  const hasApproval = await constructionLedgerHasApprovalColumns(adminClient);
  if (!hasApproval) {
    return [];
  }

  return fetchConstructionLedgerRows(async (client, select) => {
    const { data } = await client
      .from("construction_ledger")
      .select(select)
      .eq("status", "pending")
      .not("project_id", "is", null)
      .order("created_at", { ascending: false });
    return { data };
  });
}

export function summarizeConstructionLedger(
  entries: ConstructionLedgerEntry[],
  options?: { approvedOnly?: boolean },
) {
  const source =
    options?.approvedOnly === false ? entries : filterApprovedConstructionEntries(entries);
  return summarizeLedgerAmounts(source);
}

export function summarizeLedgerAmounts(
  entries: Array<Pick<ConstructionLedgerEntry, "ledger_type" | "amount">>,
) {
  const totalIncome = entries
    .filter((entry) => entry.ledger_type === "income")
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const totalExpense = entries
    .filter((entry) => entry.ledger_type === "expense")
    .reduce((sum, entry) => sum + Number(entry.amount), 0);

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    entryCount: entries.length,
  };
}

export function buildConstructionProjectPdfFilename(project: ConstructionProject) {
  const safeName = project.project_name.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `construction-ledger-${safeName}-${project.id.slice(0, 8)}.pdf`;
}

export function buildConstructionLedgerEntryPdfFilename(entry: ConstructionLedgerEntry) {
  const safeRef = formatConstructionLedgerReference(entry.ledger_number).replace(/[^a-zA-Z0-9_-]/g, "_");
  return `construction-entry-${safeRef}.pdf`;
}

export { constructionLedgerHasApprovalColumns };
