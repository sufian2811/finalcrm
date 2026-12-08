import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OfficeAccountTransactionForm } from "@/components/accounts/office-account-transaction-form";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { getOfficeDocumentSignedUrl } from "@/lib/accounts/office-documents";
import { canEditOfficeTransaction, fetchOfficeTransactionById } from "@/lib/accounts/office-transactions";

type OfficeTransactionEditPageProps = {
  params: Promise<{ transactionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OfficeTransactionEditPage({
  params,
  searchParams,
}: OfficeTransactionEditPageProps) {
  await requireActiveStaffRole("accounts");
  const { transactionId } = await params;
  const query = await searchParams;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const transaction = await fetchOfficeTransactionById(transactionId);
  if (!transaction) {
    notFound();
  }

  if (!canEditOfficeTransaction(transaction)) {
    redirect(
      `/accounts/transactions/${transactionId}?error=${encodeURIComponent("Only pending transactions can be edited.")}`,
    );
  }

  const documentUrl = await getOfficeDocumentSignedUrl(transaction.document_path);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={`/accounts/transactions/${transactionId}`}
          className="text-sm text-[#2A6478] hover:underline"
        >
          ← Back to transaction
        </Link>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Edit Pending Transaction</h1>
        <p className="mt-1 text-sm text-gray-500">
          Update details before the manager reviews this submission.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Edit Transaction</CardTitle>
          <CardDescription>
            Changes are saved immediately. The transaction stays pending for manager approval.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OfficeAccountTransactionForm mode="edit" transaction={transaction} documentUrl={documentUrl} />
        </CardContent>
      </Card>
    </div>
  );
}
