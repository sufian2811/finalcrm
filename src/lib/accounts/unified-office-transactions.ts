import { labelize } from "@/lib/accounts/constants";
import {
  fetchAllConstructionLedgerEntries,
  formatConstructionLedgerReference,
} from "@/lib/accounts/construction-projects";
import { OFFICE_TRANSACTION_SELECT } from "@/lib/accounts/office-transactions";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SalaryRecordWithRegion } from "@/lib/hr/hr-salaries";
import type {
  AccountTransaction,
  AccountTransactionType,
  ApprovalStatus,
  ConstructionLedgerEntry,
} from "@/lib/auth/types";

export type UnifiedOfficeTransactionSource = "transaction" | "salary" | "construction";

export type UnifiedOfficeTransaction = {
  rowKey: string;
  id: string;
  source: UnifiedOfficeTransactionSource;
  sourceLabel: string;
  referenceDate: string;
  createdAt: string;
  transactionType: AccountTransactionType;
  accountName: string;
  category: string | null;
  amount: number;
  description: string;
  vendorName: string | null;
  referenceNo: string | null;
  documentPath: string | null;
  documentName: string | null;
  status: ApprovalStatus;
  paymentMode: string | null;
  viewHref: string;
  pdfHref: string | null;
  canEdit: boolean;
  editHref: string | null;
  createdBy: string | null;
};

export type UnifiedOfficeTransactionFilters = {
  type?: "all" | AccountTransactionType;
  status?: "all" | ApprovalStatus;
  dateFrom?: string;
  dateTo?: string;
};

function mapSalaryStatus(status: SalaryRecordWithRegion["salary_status"]): ApprovalStatus {
  if (status === "paid") return "approved";
  return "pending";
}


function isPakistanSalaryRecord(record: SalaryRecordWithRegion) {
  const region = record.hr_employees?.employee_region;
  return region !== "uae";
}

export function normalizeAccountTransaction(transaction: AccountTransaction): UnifiedOfficeTransaction {
  return {
    rowKey: `transaction-${transaction.id}`,
    id: transaction.id,
    source: "transaction",
    sourceLabel: "Transaction",
    referenceDate: transaction.reference_date,
    createdAt: transaction.created_at,
    transactionType: transaction.transaction_type,
    accountName: transaction.account_name || "—",
    category: transaction.category,
    amount: Number(transaction.amount),
    description: transaction.description,
    vendorName: transaction.vendor_name,
    referenceNo: transaction.reference_no,
    documentPath: transaction.document_path,
    documentName: transaction.document_name,
    status: transaction.status,
    paymentMode: transaction.payment_mode,
    viewHref: `/accounts/transactions/${transaction.id}`,
    pdfHref: `/api/accounts/transactions/${transaction.id}/pdf`,
    canEdit: transaction.status === "pending",
    editHref: transaction.status === "pending" ? `/accounts/transactions/${transaction.id}/edit` : null,
    createdBy: transaction.created_by,
  };
}

function normalizeSalaryRecord(record: SalaryRecordWithRegion): UnifiedOfficeTransaction {
  const referenceDate = record.due_date ?? record.created_at.slice(0, 10);
  const period = record.period_label ? ` (${record.period_label})` : "";

  return {
    rowKey: `salary-${record.id}`,
    id: record.id,
    source: "salary",
    sourceLabel: "Salary",
    referenceDate,
    createdAt: record.created_at,
    transactionType: "expense",
    accountName: "Payroll",
    category: "salaries",
    amount: Number(record.amount),
    description: `Salary — ${record.employee_name}${period}`,
    vendorName: record.employee_name,
    referenceNo: record.period_label,
    documentPath: null,
    documentName: null,
    status: mapSalaryStatus(record.salary_status),
    paymentMode: null,
    viewHref: record.hr_employee_id
      ? `/hr/employees/${record.hr_employee_id}`
      : "/accounts/dashboard",
    pdfHref: null,
    canEdit: false,
    editHref: null,
    createdBy: record.created_by,
  };
}

function normalizeConstructionEntry(entry: ConstructionLedgerEntry): UnifiedOfficeTransaction {
  const projectId = entry.project_id ?? "";
  const ledgerRef = formatConstructionLedgerReference(entry.ledger_number);

  return {
    rowKey: `construction-${entry.id}`,
    id: entry.id,
    source: "construction",
    sourceLabel: "Ledger",
    referenceDate: entry.ledger_date,
    createdAt: entry.created_at,
    transactionType: entry.ledger_type,
    accountName: entry.project_name,
    category: entry.category,
    amount: Number(entry.amount),
    description: entry.description || entry.sub_category || labelize(entry.category),
    vendorName: entry.payee_name || entry.vendor_name,
    referenceNo: entry.reference_invoice_no || ledgerRef,
    documentPath: entry.document_path,
    documentName: entry.document_name,
    status: entry.status,
    paymentMode: entry.payment_mode,
    viewHref: projectId
      ? `/accounts/construction-ledger/${projectId}/entries/${entry.id}`
      : "/accounts/construction-ledger",
    pdfHref: projectId
      ? `/api/accounts/construction-ledger/${projectId}/entries/${entry.id}/pdf`
      : null,
    canEdit: entry.status === "pending" || entry.status === "rejected",
    editHref:
      projectId && (entry.status === "pending" || entry.status === "rejected")
        ? `/accounts/construction-ledger/${projectId}/entries/${entry.id}/edit`
        : null,
    createdBy: entry.created_by,
  };
}

function matchesFilters(row: UnifiedOfficeTransaction, filters: UnifiedOfficeTransactionFilters) {
  if (filters.type && filters.type !== "all" && row.transactionType !== filters.type) {
    return false;
  }

  if (filters.status && filters.status !== "all" && row.status !== filters.status) {
    return false;
  }

  if (filters.dateFrom && row.referenceDate < filters.dateFrom) {
    return false;
  }

  if (filters.dateTo && row.referenceDate > filters.dateTo) {
    return false;
  }

  return true;
}

function sortUnifiedRows(rows: UnifiedOfficeTransaction[]) {
  return [...rows].sort((a, b) => {
    const dateCompare = b.referenceDate.localeCompare(a.referenceDate);
    if (dateCompare !== 0) return dateCompare;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function fetchUnifiedOfficeTransactions(filters: UnifiedOfficeTransactionFilters = {}) {
  const adminClient = createAdminClient();

  const [{ data: transactionsRaw }, { data: salariesRaw }, constructionEntries] = await Promise.all([
    adminClient
      .from("account_transactions")
      .select(OFFICE_TRANSACTION_SELECT)
      .eq("accounts_module", "office")
      .order("reference_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<AccountTransaction[]>(),
    adminClient
      .from("salary_records")
      .select(
        "*,hr_employees(employee_region)",
      )
      .order("created_at", { ascending: false })
      .returns<SalaryRecordWithRegion[]>(),
    fetchAllConstructionLedgerEntries(),
  ]);

  // A salary that was added to a ledger is shown once, as its ledger entry, so
  // it follows the manager's approval and is not counted twice.
  const ledgerEntryIds = new Set(constructionEntries.map((entry) => entry.id));
  const rows = [
    ...(transactionsRaw ?? []).map(normalizeAccountTransaction),
    ...(salariesRaw ?? [])
      .filter(isPakistanSalaryRecord)
      .filter((record) => !record.ledger_entry_id || !ledgerEntryIds.has(record.ledger_entry_id))
      .map(normalizeSalaryRecord),
    ...constructionEntries.filter((entry) => entry.project_id).map(normalizeConstructionEntry),
  ]
    .filter((row) => matchesFilters(row, filters));

  return sortUnifiedRows(rows);
}

export function summarizeUnifiedOfficeTransactions(rows: UnifiedOfficeTransaction[]) {
  const approvedIncome = rows
    .filter((row) => row.transactionType === "income" && row.status === "approved")
    .reduce((sum, row) => sum + row.amount, 0);
  const approvedExpense = rows
    .filter((row) => row.transactionType === "expense" && row.status === "approved")
    .reduce((sum, row) => sum + row.amount, 0);

  return {
    recordCount: rows.length,
    approvedIncome,
    approvedExpense,
  };
}
