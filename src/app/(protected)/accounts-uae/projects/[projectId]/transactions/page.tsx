import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UaeAccountsTransactionsTable } from "@/components/accounts/uae-accounts-transactions-table";
import { UaeStatementDownloadPanel } from "@/components/accounts/uae-statement-download-panel";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatUaeCurrency } from "@/lib/accounts/constants";
import { buildDocumentUrlMap } from "@/lib/accounts/uae-documents";
import { UAE_TRANSACTION_SELECT } from "@/lib/accounts/uae-transactions";
import { fetchUaeProjectById } from "@/lib/accounts/uae-projects";
import type { AccountTransaction } from "@/lib/auth/types";

type UaeProjectTransactionsPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UaeProjectTransactionsPage({
  params,
  searchParams,
}: UaeProjectTransactionsPageProps) {
  await requireActiveStaffRole("accounts_uae");
  const { projectId } = await params;
  const queryParams = await searchParams;
  const typeFilter =
    typeof queryParams.type === "string" && ["all", "income", "expense"].includes(queryParams.type)
      ? queryParams.type
      : "all";
  const statusFilter =
    typeof queryParams.status === "string" &&
    ["all", "pending", "approved", "rejected"].includes(queryParams.status)
      ? queryParams.status
      : "all";
  const dateFrom = typeof queryParams.date_from === "string" ? queryParams.date_from : "";
  const dateTo = typeof queryParams.date_to === "string" ? queryParams.date_to : "";

  const project = await fetchUaeProjectById(projectId);
  if (!project) {
    notFound();
  }

  const adminClient = createAdminClient();
  let query = adminClient
    .from("account_transactions")
    .select(UAE_TRANSACTION_SELECT)
    .eq("accounts_module", "uae")
    .eq("uae_project_id", projectId)
    .order("reference_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (typeFilter !== "all") query = query.eq("transaction_type", typeFilter);
  if (statusFilter !== "all") query = query.eq("status", statusFilter);
  if (dateFrom) query = query.gte("reference_date", dateFrom);
  if (dateTo) query = query.lte("reference_date", dateTo);

  const { data: transactionsRaw } = await query.returns<AccountTransaction[]>();
  const transactions = transactionsRaw ?? [];
  const documentUrls = await buildDocumentUrlMap(
    transactions.map((transaction) => transaction.document_path ?? "").filter(Boolean),
  );

  const approvedIncome = transactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpense = transactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={`/accounts-uae/projects/${projectId}`}
          className="text-sm text-[#2A6478] hover:underline"
        >
          ← Back to {project.project_name}
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{project.project_name} Statement</h1>
        <p className="mt-1 text-sm text-gray-500">
          Full transaction history and downloadable statements for this project. Approved totals only.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Records", value: String(transactions.length) },
          { label: "Approved Income", value: formatUaeCurrency(approvedIncome) },
          { label: "Approved Expense", value: formatUaeCurrency(approvedExpense) },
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
            Export a branded PDF or CSV statement for {project.project_name} for the last week, last month, or a custom date range.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UaeStatementDownloadPanel
            typeFilter={typeFilter}
            statusFilter={statusFilter}
            dateFrom={dateFrom}
            dateTo={dateTo}
            projectId={projectId}
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>{transactions.length} record(s) matching current filters.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            action={`/accounts-uae/projects/${projectId}/transactions`}
            method="get"
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5"
          >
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

          <UaeAccountsTransactionsTable
            transactions={transactions}
            documentUrls={documentUrls}
            emptyMessage="No transactions recorded for this project yet."
          />
        </CardContent>
      </Card>
    </div>
  );
}
