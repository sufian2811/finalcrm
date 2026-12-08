import type { AccountTransaction, UaeProject } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

export const UAE_PROJECT_SELECT = "id,project_name,site_location,created_by,created_at,updated_at";

export async function fetchUaeProjects() {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("uae_projects")
    .select(UAE_PROJECT_SELECT)
    .order("project_name", { ascending: true })
    .returns<UaeProject[]>();

  return data ?? [];
}

export async function fetchUaeProjectById(projectId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("uae_projects")
    .select(UAE_PROJECT_SELECT)
    .eq("id", projectId)
    .maybeSingle<UaeProject>();

  return data;
}

export function summarizeUaeProjectTransactions(
  transactions: Array<Pick<AccountTransaction, "transaction_type" | "amount" | "status">>,
) {
  const approvedIncome = transactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpense = transactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const pendingCount = transactions.filter((t) => t.status === "pending").length;

  return {
    approvedIncome,
    approvedExpense,
    approvedBalance: approvedIncome - approvedExpense,
    pendingCount,
    transactionCount: transactions.length,
  };
}

export function buildUaeProjectStatementFilename(
  projectName: string,
  dateFrom: string,
  dateTo: string,
  format: "csv" | "pdf",
) {
  const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, "_");
  const extension = format === "pdf" ? "pdf" : "csv";
  return `uae-project-${safeName}-statement-${dateFrom}-to-${dateTo}.${extension}`;
}

export function buildAllProjectsExpenseStatementFilename(
  dateFrom: string,
  dateTo: string,
  format: "csv" | "pdf",
) {
  const extension = format === "pdf" ? "pdf" : "csv";
  return `uae-all-projects-expenses-${dateFrom}-to-${dateTo}.${extension}`;
}

export function buildUaeProjectNameMap(projects: UaeProject[]) {
  return Object.fromEntries(projects.map((project) => [project.id, project.project_name]));
}

export async function fetchAllUaeProjectExpenses(filters?: {
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const adminClient = createAdminClient();
  let query = adminClient
    .from("account_transactions")
    .select("id,transaction_type,amount,account_name,description,category,reference_date,uae_project_id,document_path,document_name,payment_mode,vendor_name,reference_no,notes,status,created_at")
    .eq("accounts_module", "uae")
    .eq("transaction_type", "expense")
    .not("uae_project_id", "is", null)
    .order("reference_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.dateFrom) {
    query = query.gte("reference_date", filters.dateFrom);
  }
  if (filters?.dateTo) {
    query = query.lte("reference_date", filters.dateTo);
  }

  const { data } = await query.returns<
    Pick<
      AccountTransaction,
      | "id"
      | "transaction_type"
      | "amount"
      | "account_name"
      | "description"
      | "category"
      | "reference_date"
      | "uae_project_id"
      | "document_path"
      | "document_name"
      | "payment_mode"
      | "vendor_name"
      | "reference_no"
      | "notes"
      | "status"
      | "created_at"
    >[]
  >();

  return data ?? [];
}
