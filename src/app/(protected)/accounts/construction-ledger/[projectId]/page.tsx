import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConstructionLedgerForm } from "@/components/accounts/construction-ledger-form";
import { ConstructionLedgerTable } from "@/components/accounts/construction-ledger-table";
import { AddLedgerPayeeForm } from "@/components/accounts/add-ledger-payee-form";
import { fetchLedgerPayees } from "@/lib/accounts/ledger-payees";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatCurrency } from "@/lib/accounts/constants";
import { buildOfficeDocumentUrlMap } from "@/lib/accounts/office-documents";
import {
  fetchConstructionLedgerEntriesByProject,
  fetchConstructionProjectById,
  summarizeConstructionLedger,
} from "@/lib/accounts/construction-projects";
import { buildProfileDisplayMap, formatProfileDisplayName } from "@/lib/auth/profile-lookup";

type ConstructionProjectPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ConstructionProjectPage({
  params,
  searchParams,
}: ConstructionProjectPageProps) {
  const { profile } = await requireActiveStaffRole("accounts");
  const { projectId } = await params;
  const query = await searchParams;
  const message =
    typeof query.message === "string" ? decodeURIComponent(query.message) : undefined;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const project = await fetchConstructionProjectById(projectId);
  if (!project) {
    notFound();
  }

  const [entries, payees] = await Promise.all([
    fetchConstructionLedgerEntriesByProject(projectId),
    fetchLedgerPayees(),
  ]);
  const summary = summarizeConstructionLedger(entries, { approvedOnly: true });
  const pendingCount = entries.filter((entry) => entry.status === "pending").length;
  const documentUrls = await buildOfficeDocumentUrlMap(
    entries.map((entry) => entry.document_path ?? "").filter(Boolean),
  );
  const creatorEmails = await buildProfileDisplayMap(entries.map((entry) => entry.created_by));
  const recorderName = formatProfileDisplayName(profile);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/accounts/construction-ledger" className="text-sm text-[#2A6478] hover:underline">
            ← All projects
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{project.project_name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {project.site_location || "Ledger"} • {summary.entryCount} entries
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/accounts/construction-ledger/${project.id}/pdf`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
          >
            Download Ledger PDF
          </a>
        </div>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {pendingCount > 0 && (
        <p className="text-sm text-amber-700">
          {pendingCount} ledger {pendingCount === 1 ? "entry is" : "entries are"} awaiting manager approval
          and {pendingCount === 1 ? "is" : "are"} not included in totals below yet.
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Payments to Employees", value: formatCurrency(summary.totalIncome) },
          { label: "Total Expense", value: formatCurrency(summary.totalExpense) },
          { label: "Net Balance", value: formatCurrency(summary.netBalance) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Add Ledger Entry</CardTitle>
          <CardDescription>
            Add expenses, or payments sent to employees who paid for expenses. Every entry needs a supporting slip
            and goes to the manager for approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-2">
            <p className="text-xs uppercase tracking-widest text-gray-500">Payee names</p>
            <AddLedgerPayeeForm returnPath={`/accounts/construction-ledger/${project.id}`} payees={payees} />
          </div>
          <ConstructionLedgerForm
            projectId={project.id}
            projectName={project.project_name}
            siteLocation={project.site_location}
            recorderName={recorderName}
            payees={payees}
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Project Ledger Entries</CardTitle>
          <CardDescription>
            View or download individual entries for {project.project_name}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ConstructionLedgerTable
            entries={entries}
            projectId={project.id}
            documentUrls={documentUrls}
            creatorEmails={creatorEmails}
          />
        </CardContent>
      </Card>
    </div>
  );
}
