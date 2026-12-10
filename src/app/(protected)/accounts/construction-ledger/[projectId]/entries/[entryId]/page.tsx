import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatCurrency, labelize, ledgerTypeLabel } from "@/lib/accounts/constants";
import { getOfficeDocumentSignedUrl } from "@/lib/accounts/office-documents";
import {
  fetchConstructionLedgerEntryById,
  fetchConstructionProjectById,
  formatConstructionLedgerReference,
} from "@/lib/accounts/construction-projects";
import { buildProfileDisplayMap, profileDisplayLabel } from "@/lib/auth/profile-lookup";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";

type ConstructionLedgerEntryPageProps = {
  params: Promise<{ projectId: string; entryId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ConstructionLedgerEntryPage({
  params,
  searchParams,
}: ConstructionLedgerEntryPageProps) {
  await requireActiveStaffRole("accounts");
  const { projectId, entryId } = await params;
  const query = await searchParams;
  const message =
    typeof query.message === "string" ? decodeURIComponent(query.message) : undefined;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const project = await fetchConstructionProjectById(projectId);
  if (!project) {
    notFound();
  }

  const entry = await fetchConstructionLedgerEntryById(projectId, entryId);
  if (!entry) {
    notFound();
  }

  const ledgerRef = formatConstructionLedgerReference(entry.ledger_number);
  const documentUrl = await getOfficeDocumentSignedUrl(entry.document_path);
  const creatorEmails = await buildProfileDisplayMap([entry.created_by]);
  const details = [
    { label: "Project", value: project.project_name },
    { label: "Site / Location", value: project.site_location || entry.site_location || "—" },
    { label: "Ledger ID", value: ledgerRef },
    { label: "Date", value: formatDisplayDate(entry.ledger_date) },
    { label: "Type", value: ledgerTypeLabel(entry.ledger_type) },
    { label: "Payment Sent To", value: entry.payee_name || "—" },
    { label: "Category", value: labelize(entry.category) },
    { label: "Sub-Category", value: entry.sub_category || "—" },
    { label: "Amount", value: formatCurrency(Number(entry.amount)) },
    { label: "Payment Mode", value: labelize(entry.payment_mode) },
    { label: "Paid Status", value: labelize(entry.paid_status) },
    { label: "Approval Status", value: labelize(entry.status) },
    { label: "Vendor / Contractor", value: entry.vendor_name || "—" },
    { label: "Contact Number", value: entry.contact_number || "—" },
    { label: "Invoice / Bill No.", value: entry.reference_invoice_no || "—" },
    { label: "Description", value: entry.description || "—" },
    {
      label: "Supporting Document",
      value: documentUrl ? (
        <Link
          href={documentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#2A6478] hover:underline"
        >
          {entry.document_name || "View slip"}
        </Link>
      ) : (
        "—"
      ),
    },
    {
      label: "Created By",
      value: profileDisplayLabel(creatorEmails, entry.created_by),
    },
    { label: "Recorded", value: formatDisplayDateTime(entry.created_at) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href={`/accounts/construction-ledger/${projectId}`}
            className="text-sm text-[#2A6478] hover:underline"
          >
            ← Back to {project.project_name}
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Ledger Entry Details</h1>
          <p className="mt-1 text-sm text-gray-500">
            {ledgerRef} • {ledgerTypeLabel(entry.ledger_type)} • {formatCurrency(Number(entry.amount))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {entry.status !== "approved" && (
            <Link
              href={`/accounts/construction-ledger/${projectId}/entries/${entry.id}/edit`}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
            >
              Edit
            </Link>
          )}
          <a
            href={`/api/accounts/construction-ledger/${projectId}/entries/${entry.id}/pdf`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            Download PDF
          </a>
        </div>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Entry Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
              <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
              <p className="mt-1 text-sm text-[#1A1A1A] break-words">{item.value}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {entry.status === "pending" && (
        <p className="text-sm text-amber-700">
          This entry is waiting for manager approval. It will be included in project totals after approval.
        </p>
      )}
      {entry.status === "rejected" && entry.approval_note && (
        <p className="text-sm text-red-600">Manager note: {entry.approval_note}</p>
      )}
    </div>
  );
}
