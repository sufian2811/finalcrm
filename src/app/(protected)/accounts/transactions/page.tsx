import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OfficeAccountsDownloadLink } from "@/components/accounts/office-accounts-download-link";
import { OfficeAccountsTransactionsTable } from "@/components/accounts/office-accounts-transactions-table";
import { OfficeStatementDownloadPanel } from "@/components/accounts/office-statement-download-panel";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatCurrency } from "@/lib/accounts/constants";
import { buildOfficeDocumentUrlMap } from "@/lib/accounts/office-documents";
import {
  fetchUnifiedOfficeTransactions,
  summarizeUnifiedOfficeTransactions,
} from "@/lib/accounts/unified-office-transactions";
import { buildProfileDisplayMap } from "@/lib/auth/profile-lookup";

type AccountsTransactionsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AccountsTransactionsPage({
  searchParams,
}: AccountsTransactionsPageProps) {
  await requireActiveStaffRole("accounts");
  const params = await searchParams;
  const typeFilter =
    typeof params.type === "string" && ["all", "income", "expense"].includes(params.type)
      ? params.type
      : "all";
  const statusFilter =
    typeof params.status === "string" && ["all", "pending", "approved", "rejected"].includes(params.status)
      ? params.status
      : "all";
  const dateFrom = typeof params.date_from === "string" ? params.date_from : "";
  const dateTo = typeof params.date_to === "string" ? params.date_to : "";

  const transactions = await fetchUnifiedOfficeTransactions({
    type: typeFilter as "all" | "income" | "expense",
    status: statusFilter as "all" | "pending" | "approved" | "rejected",
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const summary = summarizeUnifiedOfficeTransactions(transactions);
  const creatorEmails = await buildProfileDisplayMap(
    transactions.map((transaction) => transaction.createdBy ?? ""),
  );
  const documentUrls = await buildOfficeDocumentUrlMap(
    transactions.map((transaction) => transaction.documentPath ?? "").filter(Boolean),
  );

  return (
    <div className="space-y-4">
      <div>
        <Link href="/accounts/dashboard" className="text-sm text-[#2A6478] hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">All Account Pak Transactions</h1>
        <p className="mt-1 text-sm text-gray-500">
          Full Pakistan accounts history including manual transactions, Pakistani employee salaries, and
          construction ledger entries. Income and expense totals include approved records only.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Records", value: String(summary.recordCount) },
          { label: "Approved Income", value: formatCurrency(summary.approvedIncome) },
          { label: "Approved Expense", value: formatCurrency(summary.approvedExpense) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Download Statement</CardTitle>
          <CardDescription>
            Export a branded PDF or CSV including manual transactions, Pakistani salaries, and
            construction ledger entries for the selected date range.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OfficeStatementDownloadPanel
            typeFilter={typeFilter}
            statusFilter={statusFilter}
            dateFrom={dateFrom}
            dateTo={dateTo}
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Transaction History</CardTitle>
            <CardDescription>
              {transactions.length} record(s) matching current filters across transactions, salaries, and
              construction ledgers.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <OfficeAccountsDownloadLink
              format="csv"
              typeFilter={typeFilter}
              statusFilter={statusFilter}
              dateFrom={dateFrom}
              dateTo={dateTo}
              label="CSV"
            />
            <OfficeAccountsDownloadLink
              format="pdf"
              typeFilter={typeFilter}
              statusFilter={statusFilter}
              dateFrom={dateFrom}
              dateTo={dateTo}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action="/accounts/transactions" method="get" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Type</span>
              <select
                name="type"
                defaultValue={typeFilter}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] pl-3.5 text-sm bg-white shadow-sm"
              >
                <option value="all">All types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Status</span>
              <select
                name="status"
                defaultValue={statusFilter}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] pl-3.5 text-sm bg-white shadow-sm"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Date From</span>
              <input
                name="date_from"
                type="date"
                defaultValue={dateFrom}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Date To</span>
              <input
                name="date_to"
                type="date"
                defaultValue={dateTo}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="h-10 rounded-lg border border-[#E0DDD9] px-5 text-sm hover:bg-[#F4F1ED]"
              >
                Apply filters
              </button>
            </div>
          </form>

          <OfficeAccountsTransactionsTable
            transactions={transactions}
            documentUrls={documentUrls}
            creatorEmails={creatorEmails}
          />
        </CardContent>
      </Card>
    </div>
  );
}
