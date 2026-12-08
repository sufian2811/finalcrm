import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UaeAccountTransactionForm } from "@/components/accounts/uae-account-transaction-form";
import { UaeAccountsTransactionsTable } from "@/components/accounts/uae-accounts-transactions-table";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatUaeCurrency } from "@/lib/accounts/constants";
import { buildDocumentUrlMap } from "@/lib/accounts/uae-documents";
import { UAE_TRANSACTION_SELECT } from "@/lib/accounts/uae-transactions";
import { fetchUaeProjectById, summarizeUaeProjectTransactions } from "@/lib/accounts/uae-projects";
import type { AccountTransaction } from "@/lib/auth/types";

type UaeProjectPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UaeProjectPage({ params, searchParams }: UaeProjectPageProps) {
  await requireActiveStaffRole("accounts_uae");
  const { projectId } = await params;
  const query = await searchParams;
  const message =
    typeof query.message === "string" ? decodeURIComponent(query.message) : undefined;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const project = await fetchUaeProjectById(projectId);
  if (!project) {
    notFound();
  }

  const adminClient = createAdminClient();
  const [{ data: recentTransactionsRaw }, { data: allProjectTransactionsRaw }] = await Promise.all([
    adminClient
      .from("account_transactions")
      .select(UAE_TRANSACTION_SELECT)
      .eq("accounts_module", "uae")
      .eq("uae_project_id", projectId)
      .order("reference_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<AccountTransaction[]>(),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .eq("accounts_module", "uae")
      .eq("uae_project_id", projectId)
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
  ]);

  const recentTransactions = recentTransactionsRaw ?? [];
  const allProjectTransactions = allProjectTransactionsRaw ?? [];
  const summary = summarizeUaeProjectTransactions(allProjectTransactions);
  const documentUrls = await buildDocumentUrlMap(
    recentTransactions.map((transaction) => transaction.document_path ?? "").filter(Boolean),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/accounts-uae/projects" className="text-sm text-[#2A6478] hover:underline">
            ← All projects
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{project.project_name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {summary.transactionCount} transaction(s)
          </p>
        </div>
        <Link
          href={`/accounts-uae/projects/${project.id}/transactions`}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
        >
          View statement
        </Link>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { label: "Approved Balance", value: formatUaeCurrency(summary.approvedBalance) },
          { label: "Pending Approvals", value: String(summary.pendingCount) },
          { label: "Total Records", value: String(summary.transactionCount) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Add Project Transaction</CardTitle>
          <CardDescription>
            Record income or expense for {project.project_name}. A supporting slip is required before submission.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UaeAccountTransactionForm projectId={project.id} />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent Project Transactions</CardTitle>
            <CardDescription>Latest five records for this project.</CardDescription>
          </div>
          <Link
            href={`/accounts-uae/projects/${project.id}/transactions`}
            className="text-sm text-[#2A6478] hover:underline"
          >
            See all →
          </Link>
        </CardHeader>
        <CardContent>
          <UaeAccountsTransactionsTable
            transactions={recentTransactions}
            documentUrls={documentUrls}
            emptyMessage="No transactions recorded for this project yet."
          />
        </CardContent>
      </Card>
    </div>
  );
}
