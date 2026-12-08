import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateUaeProjectForm } from "@/components/accounts/create-uae-project-form";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatUaeCurrency } from "@/lib/accounts/constants";
import { fetchUaeProjects, summarizeUaeProjectTransactions } from "@/lib/accounts/uae-projects";
import type { AccountTransaction } from "@/lib/auth/types";

type UaeProjectsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UaeProjectsPage({ searchParams }: UaeProjectsPageProps) {
  await requireActiveStaffRole("accounts_uae");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const projects = await fetchUaeProjects();
  const adminClient = createAdminClient();
  const { data: transactionsRaw } = await adminClient
    .from("account_transactions")
    .select("uae_project_id,transaction_type,amount,status")
    .eq("accounts_module", "uae")
    .not("uae_project_id", "is", null)
    .returns<Pick<AccountTransaction, "uae_project_id" | "transaction_type" | "amount" | "status">[]>();

  const transactions = transactionsRaw ?? [];
  const summaryByProject = new Map<string, ReturnType<typeof summarizeUaeProjectTransactions>>();

  for (const project of projects) {
    const projectTransactions = transactions.filter((t) => t.uae_project_id === project.id);
    summaryByProject.set(project.id, summarizeUaeProjectTransactions(projectTransactions));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl tracking-tight text-[#1A1A1A]">UAE Projects</h1>
          <p className="mt-1 text-sm text-gray-500">
            Create separate projects and track income and expense for each with mandatory slips and statements.
          </p>
        </div>
        <Link
          href="/accounts-uae/projects/expenses"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
        >
          All project expenses
        </Link>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Create New Project</CardTitle>
          <CardDescription>
            Add a project by name. After creation, open it from the left menu to add income and expense slips.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateUaeProjectForm />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Projects</CardTitle>
          <CardDescription>
            {projects.length} project(s). Select a project from the left menu or open one below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {projects.length === 0 && (
            <p className="text-sm text-gray-500">No projects yet. Create your first project above.</p>
          )}
          {projects.map((project) => {
            const summary = summaryByProject.get(project.id) ?? {
              approvedIncome: 0,
              approvedExpense: 0,
              approvedBalance: 0,
              pendingCount: 0,
              transactionCount: 0,
            };

            return (
              <div
                key={project.id}
                className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 transition hover:border-[#2A6478]/40 hover:bg-white"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <Link href={`/accounts-uae/projects/${project.id}`} className="min-w-0 flex-1">
                    <p className="text-lg font-medium text-[#1A1A1A] hover:text-[#2A6478]">
                      {project.project_name}
                    </p>
                    <p className="mt-2 text-xs text-gray-500">
                      {summary.transactionCount} transaction(s)
                      {summary.pendingCount > 0 ? ` • ${summary.pendingCount} pending approval` : ""}
                    </p>
                  </Link>
                  <div className="flex flex-col gap-3 sm:items-end">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4 text-sm">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Income</p>
                        <p className="mt-1 font-medium">{formatUaeCurrency(summary.approvedIncome)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Expense</p>
                        <p className="mt-1 font-medium">{formatUaeCurrency(summary.approvedExpense)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Balance</p>
                        <p
                          className={`mt-1 font-medium ${
                            summary.approvedBalance >= 0 ? "text-green-700" : "text-red-700"
                          }`}
                        >
                          {formatUaeCurrency(summary.approvedBalance)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/accounts-uae/projects/${project.id}`}
                        className="inline-flex h-8 items-center rounded-md border border-[#E0DDD9] px-3 text-xs hover:bg-white"
                      >
                        Open project
                      </Link>
                      <Link
                        href={`/accounts-uae/projects/${project.id}/transactions`}
                        className="inline-flex h-8 items-center rounded-md border border-[#E0DDD9] px-3 text-xs hover:bg-white"
                      >
                        View statement
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
