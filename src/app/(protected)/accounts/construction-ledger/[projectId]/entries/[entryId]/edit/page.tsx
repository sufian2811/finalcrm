import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConstructionLedgerForm } from "@/components/accounts/construction-ledger-form";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { fetchLedgerPayees } from "@/lib/accounts/ledger-payees";
import {
  fetchConstructionLedgerEntryById,
  fetchConstructionProjectById,
  formatConstructionLedgerReference,
} from "@/lib/accounts/construction-projects";

type EditLedgerEntryPageProps = {
  params: Promise<{ projectId: string; entryId: string }>;
};

export default async function EditLedgerEntryPage({ params }: EditLedgerEntryPageProps) {
  await requireActiveStaffRole("accounts");
  const { projectId, entryId } = await params;
  const project = await fetchConstructionProjectById(projectId);
  if (!project) notFound();

  const entry = await fetchConstructionLedgerEntryById(projectId, entryId);
  if (!entry) notFound();

  if (entry.status === "approved") {
    redirect(
      `/accounts/construction-ledger/${projectId}/entries/${entryId}?error=${encodeURIComponent("Approved entries cannot be edited.")}`,
    );
  }
  const payees = await fetchLedgerPayees();

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={`/accounts/construction-ledger/${projectId}/entries/${entryId}`}
          className="text-sm text-[#2A6478] hover:underline"
        >
          ← Back to {formatConstructionLedgerReference(entry.ledger_number)}
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">
          Edit {entry.status === "rejected" ? "rejected" : "pending"} ledger entry
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Saving sends the entry to the manager for approval again.
        </p>
      </div>
      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>{project.project_name}</CardTitle>
          <CardDescription>Update this entry while it is waiting for approval.</CardDescription>
        </CardHeader>
        <CardContent>
          <ConstructionLedgerForm
            projectId={project.id}
            projectName={project.project_name}
            siteLocation={project.site_location}
            entry={entry}
            payees={payees}
          />
        </CardContent>
      </Card>
    </div>
  );
}
