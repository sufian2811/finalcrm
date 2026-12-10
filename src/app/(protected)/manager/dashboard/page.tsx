import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ManagerReportCard,
  ManagerStatTile,
} from "@/components/manager/manager-accounts-section";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCurrency, formatUaeCurrency } from "@/lib/accounts/constants";
import { fetchPendingConstructionLedgerEntries } from "@/lib/accounts/construction-projects";
import { MANAGER_MODULE_CONFIG } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction, Profile } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type ManagerDashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function computeApprovedBalance(
  transactions: Pick<AccountTransaction, "transaction_type" | "amount" | "status">[],
) {
  const approvedIncome = transactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpenses = transactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  return { approvedIncome, approvedExpenses, approvedBalance: approvedIncome - approvedExpenses };
}

export default async function ManagerDashboardPage({ searchParams }: ManagerDashboardPageProps) {
  const { profile } = await requireActiveStaffRole("manager");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const adminClient = createAdminClient();

  const [
    { count: employeeCount },
    { data: uaeTransactionsRaw },
    { data: pakTransactionsRaw },
    { count: uaePendingCount },
    { count: pakPendingCount },
    pendingConstructionEntries,
    { count: agentCount },
    { count: totalLeads },
    { count: closedLeads },
    { count: pendingFollowUps },
    { data: salariesRaw },
    { data: recentEmployees },
    { data: activeAgents },
  ] = await Promise.all([
    adminClient.from("hr_employees").select("id", { count: "exact", head: true }),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .eq("accounts_module", "uae")
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .eq("accounts_module", "office")
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
    adminClient
      .from("account_transactions")
      .select("id", { count: "exact", head: true })
      .eq("accounts_module", "uae")
      .eq("status", "pending"),
    adminClient
      .from("account_transactions")
      .select("id", { count: "exact", head: true })
      .eq("accounts_module", "office")
      .eq("status", "pending"),
    fetchPendingConstructionLedgerEntries(),
    adminClient.from("profiles").select("id", { count: "exact", head: true }).eq("role", "agent"),
    adminClient.from("leads").select("id", { count: "exact", head: true }),
    adminClient.from("leads").select("id", { count: "exact", head: true }).eq("status", "closed"),
    adminClient
      .from("follow_up_tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    adminClient.from("salary_records").select("salary_status,amount"),
    adminClient
      .from("hr_employees")
      .select("full_name,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    adminClient
      .from("profiles")
      .select("email,status")
      .eq("role", "agent")
      .eq("status", "active")
      .limit(5)
      .returns<Pick<Profile, "email" | "status">[]>(),
  ]);

  const uaeTotals = computeApprovedBalance(uaeTransactionsRaw ?? []);
  const pakTotals = computeApprovedBalance(pakTransactionsRaw ?? []);
  const salaries = salariesRaw ?? [];
  const salaryDue = salaries
    .filter((s) => s.salary_status === "due")
    .reduce((sum, s) => sum + Number(s.amount), 0);
  const conversionRate =
    totalLeads && totalLeads > 0 ? Math.round(((closedLeads ?? 0) / totalLeads) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#2A6478]">Management Console</p>
        <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">Manager Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review UAE and Pakistan account requests separately, then monitor HR and agent performance.
        </p>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Link
          href={MANAGER_MODULE_CONFIG.uae.dashboardPath}
          className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-5 transition hover:border-[#2A6478]/40 hover:bg-white"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#2A6478]">Accounts UAE</p>
              <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">
                {formatUaeCurrency(uaeTotals.approvedBalance)}
              </p>
              <p className="mt-1 text-sm text-gray-500">Approved balance in AED</p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
              {uaePendingCount ?? 0} pending
            </span>
          </div>
        </Link>

        <Link
          href={MANAGER_MODULE_CONFIG.office.dashboardPath}
          className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-5 transition hover:border-[#2A6478]/40 hover:bg-white"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#2A6478]">Account Pak</p>
              <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">
                {formatCurrency(pakTotals.approvedBalance)}
              </p>
              <p className="mt-1 text-sm text-gray-500">Approved balance in PKR</p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
              {(pakPendingCount ?? 0) + pendingConstructionEntries.length} pending
            </span>
          </div>
        </Link>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ManagerReportCard title="HR Report" description="Employee records overview.">
          <div className="space-y-3">
            <ManagerStatTile label="Total Employees" value={String(employeeCount ?? 0)} />
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-500">Recent additions</p>
              <div className="mt-2 space-y-2">
                {(recentEmployees ?? []).length === 0 && (
                  <p className="text-sm text-gray-500">No employees yet.</p>
                )}
                {(recentEmployees ?? []).map((employee, index) => (
                  <p key={`${employee.full_name}-${index}`} className="text-sm text-gray-600">
                    {employee.full_name} • {formatDisplayDate(employee.created_at)}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </ManagerReportCard>

        <ManagerReportCard title="Accounts Overview" description="Approved balances by module.">
          <div className="grid grid-cols-1 gap-2">
            <ManagerStatTile
              label="UAE Approved Balance"
              value={formatUaeCurrency(uaeTotals.approvedBalance)}
            />
            <ManagerStatTile
              label="Pak Approved Balance"
              value={formatCurrency(pakTotals.approvedBalance)}
            />
            <ManagerStatTile label="Salary Due (PKR)" value={formatCurrency(salaryDue)} />
          </div>
        </ManagerReportCard>

        <ManagerReportCard title="Agent Report" description="Sales team and pipeline snapshot.">
          <div className="grid grid-cols-2 gap-2">
            <ManagerStatTile label="Active Agents" value={String(agentCount ?? 0)} />
            <ManagerStatTile label="Total Leads" value={String(totalLeads ?? 0)} />
            <ManagerStatTile label="Conversion" value={`${conversionRate}%`} />
            <ManagerStatTile label="Pending Follow-ups" value={String(pendingFollowUps ?? 0)} />
          </div>
          <div className="mt-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Active agents</p>
            <div className="mt-2 space-y-1">
              {(activeAgents ?? []).map((agent) => (
                <p key={agent.email} className="text-sm text-gray-600 truncate">
                  {agent.email}
                </p>
              ))}
            </div>
          </div>
        </ManagerReportCard>
      </section>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Signed in as</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Role</p>
            <p className="mt-1 font-medium capitalize">{profile.role}</p>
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
