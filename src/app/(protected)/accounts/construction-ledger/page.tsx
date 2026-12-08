import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateConstructionProjectForm } from "@/components/accounts/create-construction-project-form";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatCurrency } from "@/lib/accounts/constants";
import {
  fetchConstructionLedgerEntriesForProjects,
  fetchConstructionProjects,
  filterApprovedConstructionEntries,
  summarizeLedgerAmounts,
} from "@/lib/accounts/construction-projects";

type ConstructionLedgerPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ConstructionLedgerPage({ searchParams }: ConstructionLedgerPageProps) {
  await requireActiveStaffRole("accounts");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const [projects, entries] = await Promise.all([
    fetchConstructionProjects(),
    fetchConstructionLedgerEntriesForProjects(),
  ]);
  const summaryByProject = new Map<string, ReturnType<typeof summarizeLedgerAmounts>>();

  for (const project of projects) {
    const projectEntries = filterApprovedConstructionEntries(
      entries.filter((entry) => entry.project_id === project.id),
    );
    summaryByProject.set(project.id, summarizeLedgerAmounts(projectEntries));
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Construction Ledger</h1>
        <p className="mt-1 text-sm text-gray-500">
          Create a separate ledger for each construction project, then add and manage its expenses individually.
        </p>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Create New Project Ledger</CardTitle>
          <CardDescription>
            Start a new construction project ledger. After creation, open the project from the left menu to add expenses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateConstructionProjectForm />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Project Ledgers</CardTitle>
          <CardDescription>
            {projects.length} project ledger(s). Select a project from the left menu or open one below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {projects.length === 0 && (
            <p className="text-sm text-gray-500">No project ledgers yet. Create your first project above.</p>
          )}
          {projects.map((project) => {
            const summary = summaryByProject.get(project.id) ?? {
              totalIncome: 0,
              totalExpense: 0,
              netBalance: 0,
              entryCount: 0,
            };

            return (
              <div
                key={project.id}
                className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 transition hover:border-[#2A6478]/40 hover:bg-white"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <Link href={`/accounts/construction-ledger/${project.id}`} className="min-w-0 flex-1">
                    <p className="text-lg font-medium text-[#1A1A1A] hover:text-[#2A6478]">
                      {project.project_name}
                    </p>
                    {project.site_location && (
                      <p className="mt-1 text-sm text-gray-500">{project.site_location}</p>
                    )}
                    <p className="mt-2 text-xs text-gray-500">{summary.entryCount} ledger entries</p>
                  </Link>
                  <div className="flex flex-col gap-3 sm:items-end">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4 text-sm">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Income</p>
                        <p className="mt-1 font-medium">{formatCurrency(summary.totalIncome)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Expense</p>
                        <p className="mt-1 font-medium">{formatCurrency(summary.totalExpense)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-500">Balance</p>
                        <p className={`mt-1 font-medium ${summary.netBalance >= 0 ? "text-green-700" : "text-red-700"}`}>
                          {formatCurrency(summary.netBalance)}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/accounts/construction-ledger/${project.id}`}
                      className="inline-flex h-8 items-center rounded-md border border-[#E0DDD9] px-3 text-xs hover:bg-white"
                    >
                      Open ledger
                    </Link>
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
