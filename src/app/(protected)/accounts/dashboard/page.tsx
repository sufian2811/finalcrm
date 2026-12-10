import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { OfficeAccountTransactionForm } from "@/components/accounts/office-account-transaction-form";
import { OfficeAccountsTransactionsTable } from "@/components/accounts/office-accounts-transactions-table";
import {
  addSalaryAction,
  markSalaryPaidAction,
  setSalaryLedgerLinkAction,
} from "@/app/(protected)/accounts/actions";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatCurrency } from "@/lib/accounts/constants";
import { buildOfficeDocumentUrlMap } from "@/lib/accounts/office-documents";
import {
  DEFAULT_SALARY_LEDGER_NAME,
  getSalaryLedgerProjectId,
  getSavedSalaryLedgerProjectId,
} from "@/lib/accounts/salary-ledger";
import { fetchLedgerPayees } from "@/lib/accounts/ledger-payees";
import { SALARY_SLIP_HR_NAME } from "@/lib/hr/salary-slip-people";
import { fetchConstructionProjects } from "@/lib/accounts/construction-projects";
import { fetchUnifiedOfficeTransactions } from "@/lib/accounts/unified-office-transactions";
import { RecordedAsBanner } from "@/components/accounts/recorded-as-banner";
import { buildProfileDisplayMap, formatProfileDisplayName } from "@/lib/auth/profile-lookup";
import type { AccountTransaction, HrEmployee, SalaryRecord } from "@/lib/auth/types";

type AccountsDashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AccountsDashboardPage({ searchParams }: AccountsDashboardPageProps) {
  const { profile } = await requireActiveStaffRole("accounts");
  const params = await searchParams;
  const message =
    typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error =
    typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;

  const adminClient = createAdminClient();
  const [
    recentUnified,
    salaryLedgerProjectId,
    savedSalaryLedgerProjectId,
    ledgerProjects,
    payees,
    { data: allOfficeRaw },
    { data: salariesRaw },
    { data: employeesRaw },
  ] = await Promise.all([
    fetchUnifiedOfficeTransactions(),
    getSalaryLedgerProjectId(),
    getSavedSalaryLedgerProjectId(),
    fetchConstructionProjects(),
    fetchLedgerPayees(),
    adminClient
        .from("account_transactions")
        .select("transaction_type,amount,status")
        .eq("accounts_module", "office")
        .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
      adminClient
        .from("salary_records")
        .select("*")
        .order("created_at", { ascending: false })
        .returns<SalaryRecord[]>(),
      adminClient
        .from("hr_employees")
        .select("id,full_name")
        .order("full_name", { ascending: true })
        .returns<Pick<HrEmployee, "id" | "full_name">[]>(),
    ]);

  const recentTransactions = recentUnified.slice(0, 8);
  const allOffice = allOfficeRaw ?? [];
  const salaries = salariesRaw ?? [];
  const employees = employeesRaw ?? [];
  const documentUrls = await buildOfficeDocumentUrlMap(
    recentTransactions.map((transaction) => transaction.documentPath ?? "").filter(Boolean),
  );
  const creatorEmails = await buildProfileDisplayMap(
    recentTransactions.map((transaction) => transaction.createdBy ?? ""),
  );
  const recorderName = formatProfileDisplayName(profile);
  const ledgerNameById = new Map(ledgerProjects.map((project) => [project.id, project.project_name]));
  const salaryLedgerName = salaryLedgerProjectId ? ledgerNameById.get(salaryLedgerProjectId) : undefined;

  const approvedIncome = allOffice
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpenses = allOffice
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const pendingCount = allOffice.filter((t) => t.status === "pending").length;
  const salaryDue = salaries
    .filter((s) => s.salary_status === "due")
    .reduce((sum, s) => sum + Number(s.amount), 0);
  const salaryOngoing = salaries
    .filter((s) => s.salary_status === "ongoing")
    .reduce((sum, s) => sum + Number(s.amount), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Account Pak Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Record Pakistan income and expense with mandatory supporting documents, then send to manager for approval.
          </p>
        </div>
        <Link
          href="/accounts/transactions"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
        >
          View all transactions
        </Link>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <RecordedAsBanner displayName={recorderName} />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Approved Balance", value: formatCurrency(approvedIncome - approvedExpenses) },
          { label: "Pending Approvals", value: String(pendingCount) },
          { label: "Salary Due", value: formatCurrency(salaryDue) },
          { label: "Total Records", value: String(allOffice.length) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4">
            <p className="text-xs uppercase tracking-widest text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{item.value}</p>
            {item.label === "Salary Due" && salaryOngoing > 0 && (
              <p className="mt-1 text-xs text-gray-500">Ongoing: {formatCurrency(salaryOngoing)}</p>
            )}
          </div>
        ))}
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Add Transaction</CardTitle>
          <CardDescription>
            Income and expense entries require an uploaded slip or document before submission.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OfficeAccountTransactionForm ledgers={ledgerProjects} payees={payees} />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Latest five records. Open All Transactions for full history and statements.</CardDescription>
          </div>
          <Link href="/accounts/transactions" className="text-sm text-[#2A6478] hover:underline">
            See all →
          </Link>
        </CardHeader>
        <CardContent>
          <OfficeAccountsTransactionsTable
            transactions={recentTransactions}
            documentUrls={documentUrls}
            creatorEmails={creatorEmails}
          />
        </CardContent>
      </Card>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Salary Records</CardTitle>
          <CardDescription>
            Track salary due and ongoing payments. Each salary can be added to a ledger, where it waits for manager
            approval.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={setSalaryLedgerLinkAction}
            className="mb-4 flex flex-col gap-2 rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3 md:flex-row md:items-end"
          >
            <label className="block flex-1 space-y-1.5">
              <span className="text-sm text-[#1A1A1A]">Default salary ledger</span>
              <div className="relative">
                <select
                  name="project_id"
                  defaultValue={savedSalaryLedgerProjectId ?? ""}
                  className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm"
                >
                  <option value="">
                    {salaryLedgerName && !savedSalaryLedgerProjectId
                      ? `${salaryLedgerName} (automatic)`
                      : `${DEFAULT_SALARY_LEDGER_NAME} if it exists, otherwise none`}
                  </option>
                  {ledgerProjects.map((project) => (
                    <option key={project.id} value={project.id}>{project.project_name}</option>
                  ))}
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
              </div>
              <span className="block text-xs text-gray-500">
                {salaryLedgerName
                  ? `New salaries go to the ${salaryLedgerName} ledger unless you choose another one below.`
                  : `Create a ledger named "${DEFAULT_SALARY_LEDGER_NAME}" or choose one here to post salaries automatically.`}
              </span>
            </label>
            <AdminFormSubmitButton idleText="Save default" pendingText="Saving..." variant="outline" className="h-10 rounded-lg text-sm md:w-fit md:px-6" />
          </form>

          <form action={addSalaryAction} className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Input name="employee_name" placeholder="Employee name *" required className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm" />
            <div className="relative">
              <select name="hr_employee_id" defaultValue="" className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm">
                <option value="">Link HR employee (optional)</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>{employee.full_name}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
            <Input name="amount" type="number" min="0.01" step="0.01" placeholder="Amount *" required className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm" />
            <div className="relative">
              <select name="salary_status" required defaultValue="due" className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm">
                <option value="due">Due</option>
                <option value="ongoing">Ongoing</option>
                <option value="paid">Paid</option>
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
            <Input name="period_label" placeholder="Period (e.g. March 2026)" className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm" />
            <Input name="due_date" type="date" className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm" />
            <div className="relative">
              <select
                name="ledger_project_id"
                defaultValue={salaryLedgerProjectId ?? "none"}
                aria-label="Ledger for this salary"
                className="h-10 w-full appearance-none rounded-lg border border-[#CEC8BF] pl-3.5 pr-10 text-sm bg-white shadow-sm"
              >
                <option value="none">Ledger: None (do not add to a ledger)</option>
                {ledgerProjects.map((project) => (
                  <option key={project.id} value={project.id}>Ledger: {project.project_name}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
            <Input name="hr_name" defaultValue={SALARY_SLIP_HR_NAME} placeholder="HR name" aria-label="HR name" className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm" />
            <Input name="notes" placeholder="Notes" className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm md:col-span-2 xl:col-span-3" />
            <AdminFormSubmitButton idleText="Add salary record" pendingText="Adding..." className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8" />
          </form>

          <div className="mt-5 space-y-2">
            {salaries.length === 0 && <p className="text-sm text-gray-500">No salary records yet.</p>}
            {salaries.slice(0, 10).map((salary) => (
              <div key={salary.id} className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3 text-sm">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-[#1A1A1A]">{salary.employee_name}</p>
                    <p className="text-gray-600">
                      {formatCurrency(Number(salary.amount))} • <span className="capitalize">{salary.salary_status}</span>
                      {salary.period_label ? ` • ${salary.period_label}` : ""}
                      {salary.ledger_project_id && ledgerNameById.get(salary.ledger_project_id)
                        ? ` • Ledger: ${ledgerNameById.get(salary.ledger_project_id)}`
                        : ""}
                      {` • HR: ${salary.hr_name || SALARY_SLIP_HR_NAME}`}
                    </p>
                  </div>
                  {salary.salary_status !== "paid" && (
                    <form action={markSalaryPaidAction}>
                      <input type="hidden" name="salaryId" value={salary.id} />
                      <AdminFormSubmitButton idleText="Mark paid" pendingText="Updating..." variant="outline" className="h-9 rounded-lg text-sm" />
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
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
