import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ManagerAllAccountsDownloadLink } from "@/components/manager/manager-all-accounts-download-link";
import {
  ManagerAccountsHistoryTable,
  ManagerPendingApprovals,
  ManagerPendingConstructionApprovals,
  ManagerStatTile,
} from "@/components/manager/manager-accounts-section";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACCOUNT_TRANSACTION_SELECT, formatCurrency, formatUaeCurrency } from "@/lib/accounts/constants";
import { buildAccountDocumentUrlMap } from "@/lib/accounts/account-document-urls";
import { fetchPendingConstructionLedgerEntries } from "@/lib/accounts/construction-projects";
import { buildOfficeDocumentUrlMap } from "@/lib/accounts/office-documents";
import { buildProfileDisplayMap } from "@/lib/auth/profile-lookup";
import type { AccountTransaction } from "@/lib/auth/types";

type ManagerAccountsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TRANSACTION_SELECT = ACCOUNT_TRANSACTION_SELECT;

export default async function ManagerAccountsPage({ searchParams }: ManagerAccountsPageProps) {
  await requireActiveStaffRole("manager");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const statusFilter =
    typeof params.status === "string" && ["all", "pending", "approved", "rejected"].includes(params.status)
      ? params.status
      : "all";
  const typeFilter =
    typeof params.type === "string" && ["all", "income", "expense"].includes(params.type)
      ? params.type
      : "all";
  const dateFrom = typeof params.date_from === "string" ? params.date_from : "";
  const dateTo = typeof params.date_to === "string" ? params.date_to : "";
  const account = typeof params.account === "string" ? params.account.trim() : "";
  const moduleFilter =
    typeof params.module === "string" && ["all", "office", "uae"].includes(params.module)
      ? params.module
      : "all";

  const adminClient = createAdminClient();

  let query = adminClient
    .from("account_transactions")
    .select(TRANSACTION_SELECT)
    .order("reference_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (statusFilter !== "all") query = query.eq("status", statusFilter);
  if (typeFilter !== "all") query = query.eq("transaction_type", typeFilter);
  if (dateFrom) query = query.gte("reference_date", dateFrom);
  if (dateTo) query = query.lte("reference_date", dateTo);
  if (account) query = query.ilike("account_name", `%${account}%`);
  if (moduleFilter !== "all") query = query.eq("accounts_module", moduleFilter);

  const [{ data: transactionsRaw }, { data: pendingRaw }, { data: summaryRaw }] = await Promise.all([
    query.returns<AccountTransaction[]>(),
    adminClient
      .from("account_transactions")
      .select(TRANSACTION_SELECT)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .returns<AccountTransaction[]>(),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
  ]);

  const transactions = transactionsRaw ?? [];
  const pendingTransactions = pendingRaw ?? [];
  const summary = summaryRaw ?? [];

  const filteredIncome = transactions
    .filter((t) => t.transaction_type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const filteredExpense = transactions
    .filter((t) => t.transaction_type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedBalance =
    summary
      .filter((t) => t.transaction_type === "income" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0) -
    summary
      .filter((t) => t.transaction_type === "expense" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0);

  const pendingConstructionEntries = await fetchPendingConstructionLedgerEntries();

  const profileIds = [
    ...transactions.map((t) => t.created_by),
    ...pendingTransactions.map((t) => t.created_by),
    ...transactions.map((t) => t.approved_by).filter(Boolean) as string[],
    ...pendingConstructionEntries.map((entry) => entry.created_by),
  ];
  const profileEmails = await buildProfileDisplayMap([...new Set(profileIds)]);
  const documentUrls = {
    ...(await buildAccountDocumentUrlMap([...transactions, ...pendingTransactions])),
    ...(await buildOfficeDocumentUrlMap(
      pendingConstructionEntries.map((entry) => entry.document_path ?? "").filter(Boolean),
    )),
  };

  const formatStatCurrency = moduleFilter === "uae" ? formatUaeCurrency : formatCurrency;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/manager/dashboard" className="text-sm text-[#2A6478] hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Accounts History &amp; Approvals</h1>
        <p className="mt-1 text-sm text-gray-500">
          Complete record of all account office transactions and manager approval decisions.
        </p>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ManagerStatTile
          label="Pending"
          value={String(pendingTransactions.length + pendingConstructionEntries.length)}
          tone="warning"
        />
        <ManagerStatTile label="Filtered Income" value={formatStatCurrency(filteredIncome)} tone="success" />
        <ManagerStatTile label="Filtered Expense" value={formatStatCurrency(filteredExpense)} tone="danger" />
        <ManagerStatTile label="Approved Balance (All)" value={formatStatCurrency(approvedBalance)} />
      </section>

      {pendingTransactions.length > 0 && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader>
            <CardTitle>Pending Account Transactions</CardTitle>
            <CardDescription>{pendingTransactions.length} transaction(s) awaiting review.</CardDescription>
          </CardHeader>
          <CardContent>
            <ManagerPendingApprovals
              transactions={pendingTransactions}
              creatorEmails={profileEmails}
              documentUrls={documentUrls}
              returnPath="/manager/accounts"
            />
          </CardContent>
        </Card>
      )}

      {pendingConstructionEntries.length > 0 && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader>
            <CardTitle>Pending Construction Ledger Entries</CardTitle>
            <CardDescription>
              {pendingConstructionEntries.length} construction ledger entry(ies) awaiting review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ManagerPendingConstructionApprovals
              entries={pendingConstructionEntries}
              creatorEmails={profileEmails}
              documentUrls={documentUrls}
              returnPath="/manager/accounts"
            />
          </CardContent>
        </Card>
      )}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Search the full accounts approval history.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/manager/accounts" method="get" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Status</span>
              <select
                name="status"
                defaultValue={statusFilter}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] pl-3.5 text-sm bg-white shadow-sm"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Type</span>
              <select
                name="type"
                defaultValue={typeFilter}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] pl-3.5 text-sm bg-white shadow-sm"
              >
                <option value="all">All</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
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
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Module</span>
              <select
                name="module"
                defaultValue={moduleFilter}
                className="h-10 w-full rounded-lg border border-[#CEC8BF] pl-3.5 text-sm bg-white shadow-sm"
              >
                <option value="all">All modules</option>
                <option value="office">Accounts Office</option>
                <option value="uae">Accounts UAE</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs uppercase tracking-widest text-gray-500">Account</span>
              <input
                name="account"
                defaultValue={account}
                placeholder="Search account"
                className="h-10 w-full rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
              />
            </label>
            <div className="md:col-span-2 xl:col-span-6">
              <button
                type="submit"
                className="h-10 rounded-lg border border-[#E0DDD9] px-5 text-sm hover:bg-[#F4F1ED]"
              >
                Apply filters
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>All Transactions ({transactions.length})</CardTitle>
            <CardDescription>
              Full history including submitted by, reviewed by, status, and approval notes.
            </CardDescription>
          </div>
          <ManagerAllAccountsDownloadLink
            statusFilter={statusFilter}
            typeFilter={typeFilter}
            dateFrom={dateFrom}
            dateTo={dateTo}
            account={account}
            moduleFilter={moduleFilter}
          />
        </CardHeader>
        <CardContent>
          <ManagerAccountsHistoryTable
            transactions={transactions}
            creatorEmails={profileEmails}
            approverEmails={profileEmails}
            documentUrls={documentUrls}
            showActions
            showRequestLinks
            returnPath="/manager/accounts"
          />
        </CardContent>
      </Card>
    </div>
  );
}
