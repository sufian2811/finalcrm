import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UaeAccountTransactionForm } from "@/components/accounts/uae-account-transaction-form";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { getUaeDocumentSignedUrl } from "@/lib/accounts/uae-documents";
import { canEditUaeTransaction, fetchUaeTransactionById } from "@/lib/accounts/uae-transactions";

type UaeTransactionEditPageProps = {
  params: Promise<{ transactionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UaeTransactionEditPage({
  params,
  searchParams,
}: UaeTransactionEditPageProps) {
  await requireActiveStaffRole("accounts_uae");
  const { transactionId } = await params;
  const query = await searchParams;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const transaction = await fetchUaeTransactionById(transactionId);
  if (!transaction) {
    notFound();
  }

  if (!canEditUaeTransaction(transaction)) {
    redirect(
      `/accounts-uae/transactions/${transactionId}?error=${encodeURIComponent("Only pending transactions can be edited.")}`,
    );
  }

  const documentUrl = await getUaeDocumentSignedUrl(transaction.document_path);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={`/accounts-uae/transactions/${transactionId}`}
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
          <UaeAccountTransactionForm mode="edit" transaction={transaction} documentUrl={documentUrl} />
        </CardContent>
      </Card>
    </div>
  );
}
