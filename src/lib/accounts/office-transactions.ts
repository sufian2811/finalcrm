import type { AccountTransaction } from "@/lib/auth/types";
import { ACCOUNT_TRANSACTION_SELECT } from "@/lib/accounts/constants";
import { createAdminClient } from "@/lib/supabase/admin";

export const OFFICE_TRANSACTION_SELECT = ACCOUNT_TRANSACTION_SELECT;

export async function fetchOfficeTransactionById(transactionId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("account_transactions")
    .select(OFFICE_TRANSACTION_SELECT)
    .eq("id", transactionId)
    .eq("accounts_module", "office")
    .maybeSingle<AccountTransaction>();

  return data;
}

export function canEditOfficeTransaction(transaction: AccountTransaction) {
  return transaction.status === "pending";
}

export type OfficeStatementPeriod = "week" | "month" | "custom" | "filtered";

export function formatIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function resolveOfficeStatementDateRange(input: {
  period: OfficeStatementPeriod;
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

  if (input.period === "filtered") {
    const dateFrom = input.dateFrom?.trim() ?? "";
    const dateTo = input.dateTo?.trim() ?? "";
    if (!dateFrom && !dateTo) {
      return { dateFrom: "", dateTo: "", label: "All dates (current filters)" };
    }
    if (dateFrom && dateTo) {
      if (dateFrom > dateTo) return null;
      return { dateFrom, dateTo, label: `${dateFrom} to ${dateTo}` };
    }
    if (dateFrom) {
      return { dateFrom, dateTo: "", label: `From ${dateFrom}` };
    }
    return { dateFrom: "", dateTo, label: `Until ${dateTo}` };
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

export function buildOfficeStatementCsv(
  transactions: AccountTransaction[],
  range: { dateFrom: string; dateTo: string; label: string },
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

  const lines = [
    "Account Pak Statement",
    `Period,${escapeCsv(range.label)}`,
    `Date From,${range.dateFrom}`,
    `Date To,${range.dateTo}`,
    `Generated At,${new Date().toISOString()}`,
    "",
    "Date,Type,Account,Payment Mode,Amount (PKR),Category,Vendor,Reference No,Description,Notes,Status,Document,Submitted At",
    ...transactions.map((transaction) =>
      [
        transaction.reference_date,
        transaction.transaction_type,
        transaction.account_name,
        transaction.payment_mode,
        Number(transaction.amount).toFixed(0),
        transaction.category,
        transaction.vendor_name,
        transaction.reference_no,
        transaction.description,
        transaction.notes,
        transaction.status,
        transaction.document_name,
        transaction.created_at,
      ]
        .map(escapeCsv)
        .join(","),
    ),
    "",
    `Total Income (PKR),${income.toFixed(0)}`,
    `Total Expense (PKR),${expense.toFixed(0)}`,
    `Net Balance (PKR),${(income - expense).toFixed(0)}`,
    `Approved Income (PKR),${approvedIncome.toFixed(0)}`,
    `Approved Expense (PKR),${approvedExpense.toFixed(0)}`,
    `Approved Net Balance (PKR),${(approvedIncome - approvedExpense).toFixed(0)}`,
    `Record Count,${transactions.length}`,
  ];

  return lines.join("\n");
}

export function buildOfficeStatementFilename(dateFrom: string, dateTo: string) {
  return `pak-accounts-statement-${dateFrom}-to-${dateTo}.csv`;
}
