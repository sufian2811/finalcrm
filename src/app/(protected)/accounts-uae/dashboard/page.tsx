import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UaeAccountTransactionForm } from "@/components/accounts/uae-account-transaction-form";
import { UaeAccountsTransactionsTable } from "@/components/accounts/uae-accounts-transactions-table";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatUaeCurrency } from "@/lib/accounts/constants";
import { buildDocumentUrlMap } from "@/lib/accounts/uae-documents";
import { UAE_TRANSACTION_SELECT } from "@/lib/accounts/uae-transactions";
import type { AccountTransaction } from "@/lib/auth/types";

type AccountsUaeDashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AccountsUaeDashboardPage({ searchParams }: AccountsUaeDashboardPageProps) {
  const { profile } = await requireActiveStaffRole("accounts_uae");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const adminClient = createAdminClient();
  const [{ data: recentTransactionsRaw }, { data: allUaeRaw }] = await Promise.all([
    adminClient
      .from("account_transactions")
      .select(UAE_TRANSACTION_SELECT)
      .eq("accounts_module", "uae")
      .is("uae_project_id", null)
      .order("reference_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<AccountTransaction[]>(),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .eq("accounts_module", "uae")
      .is("uae_project_id", null)
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
  ]);

  const recentTransactions = recentTransactionsRaw ?? [];
  const allUae = allUaeRaw ?? [];
  const documentUrls = await buildDocumentUrlMap(
    recentTransactions.map((transaction) => transaction.document_path ?? "").filter(Boolean),
  );

  const approvedIncome = allUae
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpenses = allUae
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const pendingCount = allUae.filter((t) => t.status === "pending").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Accounts UAE Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Record UAE income and expense with mandatory supporting documents, then send to manager for approval.
          </p>
        </div>
        <Link
          href="/accounts-uae/transactions"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
        >
          View all transactions
        </Link>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Approved Balance", value: formatUaeCurrency(approvedIncome - approvedExpenses) },
          { label: "Pending Approvals", value: String(pendingCount) },
          { label: "Total Records", value: String(allUae.length) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Add UAE Transaction</CardTitle>
          <CardDescription>
            Income and expense entries require an uploaded slip or document before submission.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UaeAccountTransactionForm />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent UAE Transactions</CardTitle>
            <CardDescription>Latest five records. Open All Transactions for full history and statements.</CardDescription>
          </div>
          <Link href="/accounts-uae/transactions" className="text-sm text-[#2A6478] hover:underline">
            See all →
          </Link>
        </CardHeader>
        <CardContent>
          <UaeAccountsTransactionsTable transactions={recentTransactions} documentUrls={documentUrls} />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Role</p>
            <p className="mt-1 font-medium capitalize">{profile.role.replace("_", " ")}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Email</p>
            <p className="mt-1 font-medium break-all">{profile.email}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Status</p>
            <p className="mt-1 font-medium capitalize">{profile.status}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
