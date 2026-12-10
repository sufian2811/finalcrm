import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { labelize } from "@/lib/accounts/constants";
import { getAccountDocumentSignedUrl } from "@/lib/accounts/account-document-urls";
import { fetchAccountTransactionById } from "@/lib/manager/module-accounts-data";
import { getManagerModuleConfig } from "@/lib/manager/module-accounts-config";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type ManagerTransactionDetailPageProps = {
  params: Promise<{ transactionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagerTransactionDetailPage({
  params,
  searchParams,
}: ManagerTransactionDetailPageProps) {
  await requireActiveStaffRole("manager");
  const { transactionId } = await params;
  const query = await searchParams;

  const transaction = await fetchAccountTransactionById(transactionId);
  if (!transaction) {
    notFound();
  }

  const config = getManagerModuleConfig(transaction.accounts_module);
  if (!config) {
    notFound();
  }

  const adminClient = createAdminClient();
  const [{ data: creator }, { data: approver }] = await Promise.all([
    adminClient
      .from("profiles")
      .select("email")
      .eq("id", transaction.created_by)
      .maybeSingle<Pick<Profile, "email">>(),
    transaction.approved_by
      ? adminClient
          .from("profiles")
          .select("email")
          .eq("id", transaction.approved_by)
          .maybeSingle<Pick<Profile, "email">>()
      : Promise.resolve({ data: null }),
  ]);

  const documentUrl = await getAccountDocumentSignedUrl(
    transaction.document_path,
    transaction.accounts_module,
  );
  const returnPath = config.dashboardPath;

  const details = [
    { label: "Module", value: config.title },
    { label: "Type", value: labelize(transaction.transaction_type) },
    { label: "Date", value: formatDisplayDate(transaction.reference_date) },
    { label: "Account", value: transaction.account_name || "—" },
    { label: "Amount", value: config.formatAmount(Number(transaction.amount)) },
    { label: "Category", value: transaction.category ? labelize(transaction.category) : "—" },
    { label: "Description", value: transaction.description },
    { label: "Status", value: labelize(transaction.status) },
    { label: "Submitted By", value: creator?.email || "—" },
    { label: "Submitted On", value: new Date(transaction.created_at).toLocaleString() },
    { label: "Reviewed By", value: approver?.email || "—" },
    { label: "Review Note", value: transaction.approval_note || "—" },
  ];

  if (transaction.accounts_module === "uae") {
    details.splice(6, 0, {
      label: "Payment Mode",
      value: transaction.payment_mode ? labelize(transaction.payment_mode) : "—",
    });
    details.splice(7, 0, { label: "Vendor / Payee", value: transaction.vendor_name || "—" });
    details.splice(8, 0, { label: "Reference No.", value: transaction.reference_no || "—" });
    details.splice(9, 0, { label: "Notes", value: transaction.notes || "—" });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href={returnPath} className="text-sm text-[#2A6478] hover:underline">
            ← Back to {config.title}
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Request Details</h1>
          <p className="mt-1 text-sm text-gray-500">
            {transaction.description} • {config.formatAmount(Number(transaction.amount))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/manager/transactions/${transaction.id}/pdf`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
          >
            Download PDF
          </a>
        </div>
      </div>

      {typeof query.message === "string" && (
        <p className="text-sm text-green-700">{decodeURIComponent(query.message)}</p>
      )}
      {typeof query.error === "string" && (
        <p className="text-sm text-red-600">{decodeURIComponent(query.error)}</p>
      )}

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
    </div>
  );
}
