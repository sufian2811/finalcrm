import type { AccountTransaction } from "@/lib/auth/types";
import { ACCOUNT_TRANSACTION_SELECT } from "@/lib/accounts/constants";
import { createAdminClient } from "@/lib/supabase/admin";

export const UAE_TRANSACTION_SELECT = ACCOUNT_TRANSACTION_SELECT;

export async function fetchUaeTransactionById(transactionId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("account_transactions")
    .select(UAE_TRANSACTION_SELECT)
    .eq("id", transactionId)
    .eq("accounts_module", "uae")
    .maybeSingle<AccountTransaction>();

  return data;
}

export function canEditUaeTransaction(transaction: AccountTransaction) {
  return transaction.status === "pending";
}

export type UaeStatementPeriod = "week" | "month" | "custom";

export function formatIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function resolveUaeStatementDateRange(input: {
  period: UaeStatementPeriod;
  dateFrom?: string;
  dateTo?: string;
}) {
  const today = new Date();
  const end = input.dateTo?.trim() || formatIsoDate(today);

  if (input.period === "week") {
    const start = new Date(today);
    start.setDate(start.getDate() - 7);
    return { dateFrom: formatIsoDate(start), dateTo: end, label: "Last 7 days" };
  }

  if (input.period === "month") {
    const start = new Date(today);
    start.setMonth(start.getMonth() - 1);
    return { dateFrom: formatIsoDate(start), dateTo: end, label: "Last 30 days" };
  }

  const dateFrom = input.dateFrom?.trim();
  if (!dateFrom || !end) {
    return null;
  }
  if (dateFrom > end) {
    return null;
  }

  return { dateFrom, dateTo: end, label: `${dateFrom} to ${end}` };
}

function escapeCsv(value: string | number | null | undefined) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildUaeStatementCsv(
  transactions: AccountTransaction[],
  range: { dateFrom: string; dateTo: string; label: string },
  options?: {
    projectName?: string;
    statementTitle?: string;
    includeProjectColumn?: boolean;
    projectNames?: Record<string, string>;
  },
) {
  const income = transactions
    .filter((t) => t.transaction_type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const expense = transactions
    .filter((t) => t.transaction_type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedIncome = transactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpense = transactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const title =
    options?.statementTitle ??
    (options?.projectName
      ? `Accounts UAE Project Statement - ${options.projectName}`
      : "Accounts UAE Statement");

  const headerColumns = options?.includeProjectColumn
    ? "Date,Project,Type,Account,Payment Mode,Amount (AED),Category,Vendor,Reference No,Description,Notes,Status,Document,Submitted At"
    : "Date,Type,Account,Payment Mode,Amount (AED),Category,Vendor,Reference No,Description,Notes,Status,Document,Submitted At";

  const lines = [
    title,
    ...(options?.projectName ? [`Project,${escapeCsv(options.projectName)}`] : []),
    `Period,${escapeCsv(range.label)}`,
    `Date From,${range.dateFrom}`,
    `Date To,${range.dateTo}`,
    `Generated At,${new Date().toISOString()}`,
    "",
    headerColumns,
    ...transactions.map((transaction) => {
      const row = [
        transaction.reference_date,
        ...(options?.includeProjectColumn
          ? [
              options.projectNames?.[transaction.uae_project_id ?? ""] ??
                transaction.uae_project_id ??
                "—",
            ]
          : []),
        transaction.transaction_type,
        transaction.account_name,
        transaction.payment_mode,
        Number(transaction.amount).toFixed(2),
        transaction.category,
        transaction.vendor_name,
        transaction.reference_no,
        transaction.description,
        transaction.notes,
        transaction.status,
        transaction.document_name,
        transaction.created_at,
      ];
      return row.map(escapeCsv).join(",");
    }),
    "",
    `Total Income (AED),${income.toFixed(2)}`,
    `Total Expense (AED),${expense.toFixed(2)}`,
    `Net Balance (AED),${(income - expense).toFixed(2)}`,
    `Approved Income (AED),${approvedIncome.toFixed(2)}`,
    `Approved Expense (AED),${approvedExpense.toFixed(2)}`,
    `Approved Net Balance (AED),${(approvedIncome - approvedExpense).toFixed(2)}`,
    `Record Count,${transactions.length}`,
  ];

  return lines.join("\n");
}

export function buildUaeStatementFilename(dateFrom: string, dateTo: string) {
  return `uae-accounts-statement-${dateFrom}-to-${dateTo}.csv`;
}
