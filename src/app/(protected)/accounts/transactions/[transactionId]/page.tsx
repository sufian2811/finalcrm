import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { formatCurrency, labelize } from "@/lib/accounts/constants";
import { getOfficeDocumentSignedUrl } from "@/lib/accounts/office-documents";
import { canEditOfficeTransaction, fetchOfficeTransactionById } from "@/lib/accounts/office-transactions";
import { buildProfileDisplayMap, profileDisplayLabel } from "@/lib/auth/profile-lookup";
import { formatDisplayDate } from "@/lib/dates";

type OfficeTransactionDetailPageProps = {
  params: Promise<{ transactionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OfficeTransactionDetailPage({
  params,
  searchParams,
}: OfficeTransactionDetailPageProps) {
  await requireActiveStaffRole("accounts");
  const { transactionId } = await params;
  const query = await searchParams;
  const message =
    typeof query.message === "string" ? decodeURIComponent(query.message) : undefined;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const transaction = await fetchOfficeTransactionById(transactionId);
  if (!transaction) {
    notFound();
  }

  const documentUrl = await getOfficeDocumentSignedUrl(transaction.document_path);
  const editable = canEditOfficeTransaction(transaction);
  const creatorEmails = await buildProfileDisplayMap([transaction.created_by]);

  const details = [
    { label: "Type", value: labelize(transaction.transaction_type) },
    { label: "Date", value: formatDisplayDate(transaction.reference_date) },
    { label: "Account", value: transaction.account_name || "—" },
    {
      label: "Payment Mode",
      value: transaction.payment_mode ? labelize(transaction.payment_mode) : "—",
    },
    { label: "Amount", value: formatCurrency(Number(transaction.amount)) },
    { label: "Category", value: transaction.category ? labelize(transaction.category) : "—" },
    { label: "Vendor / Payee", value: transaction.vendor_name || "—" },
    { label: "Reference No.", value: transaction.reference_no || "—" },
    { label: "Description", value: transaction.description },
    { label: "Notes", value: transaction.notes || "—" },
    { label: "Status", value: labelize(transaction.status) },
    {
      label: "Created By",
      value: profileDisplayLabel(creatorEmails, transaction.created_by),
    },
    { label: "Submitted", value: new Date(transaction.created_at).toLocaleString() },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/accounts/transactions" className="text-sm text-[#2A6478] hover:underline">
            ← Back to all transactions
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Transaction Details</h1>
          <p className="mt-1 text-sm text-gray-500">
            {transaction.description} • {formatCurrency(Number(transaction.amount))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/accounts/transactions/${transaction.id}/pdf`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            Download PDF
          </a>
          {editable && (
            <Link
              href={`/accounts/transactions/${transaction.id}/edit`}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
            >
              Edit transaction
            </Link>
          )}
        </div>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
              <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
              <p className="mt-1 text-sm text-[#1A1A1A] break-words">{item.value}</p>
            </div>
          ))}
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3 md:col-span-2">
            <p className="text-xs uppercase tracking-widest text-gray-500">Supporting Document</p>
            {documentUrl ? (
              <Link
                href={documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-sm text-[#2A6478] hover:underline"
              >
                {transaction.document_name || "View slip"}
              </Link>
            ) : (
              <p className="mt-1 text-sm text-[#1A1A1A]">{transaction.document_name || "—"}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {transaction.status === "pending" && (
        <p className="text-sm text-amber-700">
          This transaction is awaiting manager approval. You can edit it until it is reviewed.
        </p>
      )}
    </div>
  );
}
