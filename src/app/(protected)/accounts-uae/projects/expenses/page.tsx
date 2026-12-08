import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UaeProjectExpensesTable } from "@/components/accounts/uae-project-expenses-table";
import { UaeStatementDownloadPanel } from "@/components/accounts/uae-statement-download-panel";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatUaeCurrency } from "@/lib/accounts/constants";
import { buildDocumentUrlMap } from "@/lib/accounts/uae-documents";
import {
  buildUaeProjectNameMap,
  fetchAllUaeProjectExpenses,
  fetchUaeProjects,
} from "@/lib/accounts/uae-projects";

type UaeAllProjectExpensesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UaeAllProjectExpensesPage({
  searchParams,
}: UaeAllProjectExpensesPageProps) {
  await requireActiveStaffRole("accounts_uae");
  const params = await searchParams;
  const statusFilter =
    typeof params.status === "string" && ["all", "pending", "approved", "rejected"].includes(params.status)
      ? params.status
      : "all";
  const dateFrom = typeof params.date_from === "string" ? params.date_from : "";
  const dateTo = typeof params.date_to === "string" ? params.date_to : "";

  const [projects, expenses] = await Promise.all([
    fetchUaeProjects(),
    fetchAllUaeProjectExpenses({
      status: statusFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    }),
  ]);

  const projectNames = buildUaeProjectNameMap(projects);
  const documentUrls = await buildDocumentUrlMap(
    expenses.map((expense) => expense.document_path ?? "").filter(Boolean),
  );

  const approvedTotal = expenses
    .filter((expense) => expense.status === "approved")
    .reduce((sum, expense) => sum + Number(expense.amount), 0);
  const pendingCount = expenses.filter((expense) => expense.status === "pending").length;

  return (
    <div className="space-y-4">
      <div>
        <Link href="/accounts-uae/projects" className="text-sm text-[#2A6478] hover:underline">
          ← All projects
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">All Project Expenses</h1>
        <p className="mt-1 text-sm text-gray-500">
          Every expense from all projects in date order. Download a complete combined statement below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Total Expenses", value: String(expenses.length) },
          { label: "Approved Total", value: formatUaeCurrency(approvedTotal) },
          { label: "Pending Approval", value: String(pendingCount) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Download Complete Statement</CardTitle>
          <CardDescription>
            Export all project expenses combined as a branded PDF or CSV for the last week, last month, or a custom date range.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UaeStatementDownloadPanel
            typeFilter="expense"
            statusFilter={statusFilter}
            dateFrom={dateFrom}
            dateTo={dateTo}
            scope="all_projects"
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Expense Sequence</CardTitle>
          <CardDescription>
            {expenses.length} expense(s) from all projects, listed oldest to newest.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            action="/accounts-uae/projects/expenses"
            method="get"
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"
          >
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

          <UaeProjectExpensesTable
            expenses={expenses}
            projectNames={projectNames}
            documentUrls={documentUrls}
          />
        </CardContent>
      </Card>
    </div>
  );
}
