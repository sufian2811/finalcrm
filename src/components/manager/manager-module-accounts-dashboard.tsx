import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ManagerAccountsHistoryTable,
  ManagerPendingApprovals,
  ManagerPendingConstructionApprovals,
  ManagerStatTile,
} from "@/components/manager/manager-accounts-section";
import { ManagerStatementDownloadPanel } from "@/components/manager/manager-statement-download-panel";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { loadManagerModuleAccountsData } from "@/lib/manager/module-accounts-data";
import type { ManagerAccountsModuleKey } from "@/lib/manager/module-accounts-config";

type ManagerModuleAccountsDashboardProps = {
  moduleKey: ManagerAccountsModuleKey;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function ManagerModuleAccountsDashboard({
  moduleKey,
  searchParams,
}: ManagerModuleAccountsDashboardProps) {
  await requireActiveStaffRole("manager");

  const message =
    typeof searchParams.message === "string" ? decodeURIComponent(searchParams.message) : undefined;
  const error =
    typeof searchParams.error === "string" ? decodeURIComponent(searchParams.error) : undefined;
  const historyStatus =
    typeof searchParams.history_status === "string" &&
    ["all", "pending", "approved", "rejected"].includes(searchParams.history_status)
      ? searchParams.history_status
      : "all";
  const historyType =
    typeof searchParams.history_type === "string" &&
    ["all", "income", "expense"].includes(searchParams.history_type)
      ? searchParams.history_type
      : "all";

  const data = await loadManagerModuleAccountsData(moduleKey, {
    historyStatus,
    historyType,
  });
  const { config } = data;
  const totalPendingApprovals =
    data.pendingTransactions.length + data.pendingConstructionEntries.length;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/manager/dashboard" className="text-sm text-[#2A6478] hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{config.title}</h1>
        <p className="mt-1 text-sm text-gray-500">{config.description}</p>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <ManagerStatTile
          label="Pending Approvals"
          value={String(totalPendingApprovals)}
          hint="Transactions and construction ledger entries"
          tone="warning"
        />
        <ManagerStatTile label="Approved Records" value={String(data.approvedCount)} tone="success" />
        <ManagerStatTile label="Rejected Records" value={String(data.rejectedCount)} tone="danger" />
        <ManagerStatTile
          label="Approved Balance"
          value={config.formatAmount(data.approvedBalance)}
        />
        <ManagerStatTile
          label="Approved Income"
          value={config.formatAmount(data.approvedIncome)}
          hint={`Currency: ${config.currencyLabel}`}
        />
      </section>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Pending Account Transactions</CardTitle>
          <CardDescription>
            {config.title} transaction submissions waiting for manager review.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ManagerPendingApprovals
            transactions={data.pendingTransactions}
            creatorEmails={data.profileEmails}
            documentUrls={data.documentUrls}
            returnPath={config.dashboardPath}
            showRequestLinks
          />
        </CardContent>
      </Card>

      {moduleKey === "office" && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader>
            <CardTitle>Pending Construction Ledger Entries</CardTitle>
            <CardDescription>
              Project ledger entries submitted by Account Pak staff awaiting approval.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ManagerPendingConstructionApprovals
              entries={data.pendingConstructionEntries}
              creatorEmails={data.profileEmails}
              documentUrls={data.documentUrls}
              returnPath={config.dashboardPath}
            />
          </CardContent>
        </Card>
      )}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Download Statement (PDF)</CardTitle>
          <CardDescription>
            Branded {config.currencyLabel} account statement with approved totals.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ManagerStatementDownloadPanel
            module={moduleKey}
            typeFilter={historyType}
            statusFilter={historyStatus}
            dateFrom=""
            dateTo=""
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Recent Requests</CardTitle>
          <CardDescription>
            View, download PDF, and review {config.title} transaction history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={config.dashboardPath} method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-48">
              <p className="mb-1.5 text-xs uppercase tracking-widest text-gray-500">Status</p>
              <select
                name="history_status"
                defaultValue={historyStatus}
                className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="w-full sm:w-48">
              <p className="mb-1.5 text-xs uppercase tracking-widest text-gray-500">Type</p>
              <select
                name="history_type"
                defaultValue={historyType}
                className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm"
              >
                <option value="all">All types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg border border-[#E0DDD9] px-5 text-sm hover:bg-[#F4F1ED]"
            >
              Apply
            </button>
          </form>

          <ManagerAccountsHistoryTable
            transactions={data.recentHistory}
            creatorEmails={data.profileEmails}
            approverEmails={data.profileEmails}
            documentUrls={data.documentUrls}
            showActions
            showRequestLinks
            hideModuleColumn
            returnPath={config.dashboardPath}
          />
        </CardContent>
      </Card>
    </div>
  );
}
