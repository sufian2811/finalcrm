import Link from "next/link";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  reviewConstructionLedgerAction,
  reviewTransactionAction,
} from "@/app/(protected)/manager/actions";
import { formatAmountForModule, formatCurrency, labelize, moduleLabel, ledgerTypeLabel } from "@/lib/accounts/constants";
import { formatConstructionLedgerReference } from "@/lib/accounts/construction-projects";
import type { AccountTransaction, ConstructionLedgerEntry } from "@/lib/auth/types";
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/dates";

type ProfileLookup = Record<string, string>;

function ManagerRequestLinks({ transactionId }: { transactionId: string }) {
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <Link href={`/manager/transactions/${transactionId}`} className="text-[#2A6478] hover:underline">
        View
      </Link>
      <a
        href={`/api/manager/transactions/${transactionId}/pdf`}
        className="text-[#2A6478] hover:underline"
      >
        PDF
      </a>
    </div>
  );
}

type ManagerPendingApprovalsProps = {
  transactions: AccountTransaction[];
  creatorEmails: ProfileLookup;
  documentUrls?: Record<string, string | null>;
  returnPath?: string;
  showRequestLinks?: boolean;
};

export function ManagerPendingApprovals({
  transactions,
  creatorEmails,
  documentUrls = {},
  returnPath = "/manager/dashboard",
  showRequestLinks = false,
}: ManagerPendingApprovalsProps) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E0DDD9] bg-[#FAF9F7] p-8 text-center">
        <p className="text-sm font-medium text-[#1A1A1A]">No pending approvals</p>
        <p className="mt-1 text-sm text-gray-500">All account office submissions have been reviewed.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {transactions.map((transaction) => (
        <div
          key={transaction.id}
          className="rounded-xl border border-[#FAD7CE] bg-[#FFF5F2] p-4 md:p-5"
        >
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                    transaction.transaction_type === "income"
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {transaction.transaction_type}
                </span>
                <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                  Pending
                </span>
                <span className="inline-flex rounded-full bg-[#2A6478]/10 px-2.5 py-1 text-xs font-medium text-[#2A6478]">
                  {moduleLabel(transaction.accounts_module ?? "office")}
                </span>
              </div>
              <p className="text-lg font-medium text-[#1A1A1A]">{transaction.description}</p>
              <div className="grid grid-cols-1 gap-1 text-sm text-gray-600 sm:grid-cols-2">
                <span>
                  Amount: {formatAmountForModule(transaction.accounts_module, Number(transaction.amount))}
                </span>
                <span>Account: {transaction.account_name || "—"}</span>
                <span>Date: {formatDisplayDate(transaction.reference_date)}</span>
                <span>Category: {transaction.category ? labelize(transaction.category) : "—"}</span>
                {transaction.accounts_module === "uae" && (
                  <>
                    <span>
                      Payment: {transaction.payment_mode ? labelize(transaction.payment_mode) : "—"}
                    </span>
                    {transaction.vendor_name && <span>Vendor: {transaction.vendor_name}</span>}
                    {transaction.reference_no && <span>Reference: {transaction.reference_no}</span>}
                  </>
                )}
                <span className="sm:col-span-2">
                  Submitted by: {creatorEmails[transaction.created_by] || "Unknown"} •{" "}
                  {formatDisplayDateTime(transaction.created_at)}
                </span>
                {transaction.document_path && documentUrls[transaction.document_path] && (
                  <span className="sm:col-span-2">
                    <Link
                      href={documentUrls[transaction.document_path]!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2A6478] hover:underline"
                    >
                      View slip: {transaction.document_name || "Open document"}
                    </Link>
                  </span>
                )}
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:min-w-[320px]">
              {showRequestLinks && (
                <div className="rounded-lg border border-[#EAE7E2] bg-white px-3 py-2">
                  <p className="mb-1 text-xs uppercase tracking-widest text-gray-500">Request</p>
                  <ManagerRequestLinks transactionId={transaction.id} />
                </div>
              )}
              <form action={reviewTransactionAction} className="flex-1">
                <input type="hidden" name="transactionId" value={transaction.id} />
                <input type="hidden" name="decision" value="approved" />
                <input type="hidden" name="returnPath" value={returnPath} />
                <AdminFormSubmitButton
                  idleText="Approve"
                  pendingText="Approving..."
                  className="h-10 w-full rounded-lg bg-green-700 hover:bg-green-800 text-white text-sm"
                />
              </form>
              <form action={reviewTransactionAction} className="flex flex-1 flex-col gap-2">
                <input type="hidden" name="transactionId" value={transaction.id} />
                <input type="hidden" name="decision" value="rejected" />
                <input type="hidden" name="returnPath" value={returnPath} />
                <Input
                  name="approval_note"
                  placeholder="Rejection note (optional)"
                  className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3 text-sm shadow-sm"
                />
                <AdminFormSubmitButton
                  idleText="Reject"
                  pendingText="Rejecting..."
                  variant="outline"
                  className="h-10 w-full rounded-lg border-red-300 text-red-700 hover:bg-red-50 text-sm"
                />
              </form>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type ManagerAccountsHistoryTableProps = {
  transactions: AccountTransaction[];
  creatorEmails: ProfileLookup;
  approverEmails: ProfileLookup;
  documentUrls?: Record<string, string | null>;
  showActions?: boolean;
  showRequestLinks?: boolean;
  hideModuleColumn?: boolean;
  returnPath?: string;
};

export function ManagerAccountsHistoryTable({
  transactions,
  creatorEmails,
  approverEmails,
  documentUrls = {},
  showActions = false,
  showRequestLinks = false,
  hideModuleColumn = false,
  returnPath = "/manager/dashboard",
}: ManagerAccountsHistoryTableProps) {
  if (transactions.length === 0) {
    return <p className="text-sm text-gray-500">No account transactions found for this filter.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[#EAE7E2]">
      <table className="w-full min-w-[960px] text-sm">
        <thead>
          <tr className="border-b border-[#E0DDD9] bg-[#FAF9F7] text-left text-xs uppercase tracking-widest text-gray-500">
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Account</th>
            <th className="px-4 py-3 font-medium">Amount</th>
            <th className="px-4 py-3 font-medium">Description</th>
            {!hideModuleColumn && <th className="px-4 py-3 font-medium">Module</th>}
            <th className="px-4 py-3 font-medium">Document</th>
            <th className="px-4 py-3 font-medium">Submitted By</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Reviewed By</th>
            <th className="px-4 py-3 font-medium">Review Note</th>
            {showRequestLinks && <th className="px-4 py-3 font-medium">Request</th>}
            {showActions && <th className="px-4 py-3 font-medium">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => (
            <tr key={transaction.id} className="border-b border-[#EAE7E2] align-top hover:bg-[#FCFBFA]">
              <td className="px-4 py-3 whitespace-nowrap">
                {formatDisplayDate(transaction.reference_date)}
              </td>
              <td className="px-4 py-3 capitalize">{transaction.transaction_type}</td>
              <td className="px-4 py-3">{transaction.account_name || "—"}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatAmountForModule(transaction.accounts_module, Number(transaction.amount))}
              </td>
              <td className="px-4 py-3 max-w-[200px]">
                <p className="truncate">{transaction.description}</p>
                {transaction.category && (
                  <p className="mt-0.5 text-xs text-gray-500">{transaction.category}</p>
                )}
              </td>
              {!hideModuleColumn && (
                <td className="px-4 py-3 text-xs">{moduleLabel(transaction.accounts_module ?? "office")}</td>
              )}
              <td className="px-4 py-3">
                {transaction.document_path && documentUrls[transaction.document_path] ? (
                  <Link
                    href={documentUrls[transaction.document_path]!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2A6478] hover:underline"
                  >
                    {transaction.document_name || "View slip"}
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3">
                <p>{creatorEmails[transaction.created_by] || "—"}</p>
                <p className="text-xs text-gray-500">
                  {formatDisplayDate(transaction.created_at)}
                </p>
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                    transaction.status === "approved"
                      ? "bg-green-100 text-green-800"
                      : transaction.status === "rejected"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {labelize(transaction.status)}
                </span>
                {transaction.approved_at && (
                  <p className="mt-1 text-xs text-gray-500">
                    {formatDisplayDate(transaction.approved_at)}
                  </p>
                )}
              </td>
              <td className="px-4 py-3">
                {transaction.approved_by
                  ? approverEmails[transaction.approved_by] || "—"
                  : "—"}
              </td>
              <td className="px-4 py-3 max-w-[160px] text-xs text-gray-600">
                {transaction.approval_note || "—"}
              </td>
              {showRequestLinks && (
                <td className="px-4 py-3">
                  <ManagerRequestLinks transactionId={transaction.id} />
                </td>
              )}
              {showActions && transaction.status === "pending" && (
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-2 min-w-[140px]">
                    <form action={reviewTransactionAction}>
                      <input type="hidden" name="transactionId" value={transaction.id} />
                      <input type="hidden" name="decision" value="approved" />
                      <input type="hidden" name="returnPath" value={returnPath} />
                      <AdminFormSubmitButton
                        idleText="Approve"
                        pendingText="..."
                        className="h-8 w-full rounded-md bg-green-700 hover:bg-green-800 text-white text-xs"
                      />
                    </form>
                    <form action={reviewTransactionAction} className="space-y-1">
                      <input type="hidden" name="transactionId" value={transaction.id} />
                      <input type="hidden" name="decision" value="rejected" />
                      <input type="hidden" name="returnPath" value={returnPath} />
                      <Input
                        name="approval_note"
                        placeholder="Note"
                        className="h-8 rounded-md border-[#CEC8BF] px-2 text-xs"
                      />
                      <AdminFormSubmitButton
                        idleText="Reject"
                        pendingText="..."
                        variant="outline"
                        className="h-8 w-full rounded-md border-red-300 text-red-700 text-xs"
                      />
                    </form>
                  </div>
                </td>
              )}
              {showActions && transaction.status !== "pending" && (
                <td className="px-4 py-3 text-xs text-gray-400">Reviewed</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type ManagerPendingConstructionApprovalsProps = {
  entries: ConstructionLedgerEntry[];
  creatorEmails: ProfileLookup;
  documentUrls?: Record<string, string | null>;
  returnPath?: string;
};

export function ManagerPendingConstructionApprovals({
  entries,
  creatorEmails,
  documentUrls = {},
  returnPath = "/manager/dashboard/accounts-pak",
}: ManagerPendingConstructionApprovalsProps) {
  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E0DDD9] bg-[#FAF9F7] p-8 text-center">
        <p className="text-sm font-medium text-[#1A1A1A]">No pending ledger entries</p>
        <p className="mt-1 text-sm text-gray-500">New project ledger submissions will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        const projectId = entry.project_id ?? "";
        return (
          <div
            key={entry.id}
            className="rounded-xl border border-[#FAD7CE] bg-[#FFF5F2] p-4 md:p-5"
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                      entry.ledger_type === "income"
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {ledgerTypeLabel(entry.ledger_type)}
                  </span>
                  <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                    Pending
                  </span>
                  <span className="inline-flex rounded-full bg-[#2A6478]/10 px-2.5 py-1 text-xs font-medium text-[#2A6478]">
                    Ledger
                  </span>
                </div>
                <p className="text-lg font-medium text-[#1A1A1A]">
                  {entry.description || labelize(entry.category)}
                </p>
                <div className="grid grid-cols-1 gap-1 text-sm text-gray-600 sm:grid-cols-2">
                  <span>Project: {entry.project_name}</span>
                  <span>Ledger ID: {formatConstructionLedgerReference(entry.ledger_number)}</span>
                  <span>Amount: {formatCurrency(Number(entry.amount))}</span>
                  <span>Date: {formatDisplayDate(entry.ledger_date)}</span>
                  <span>Category: {labelize(entry.category)}</span>
                  <span>Payment: {labelize(entry.payment_mode)}</span>
                  {entry.payee_name && <span>Paid to: {entry.payee_name}</span>}
                  <span className="sm:col-span-2">
                    Submitted by: {creatorEmails[entry.created_by] || "Unknown"} •{" "}
                    {formatDisplayDateTime(entry.created_at)}
                  </span>
                  {entry.document_path && documentUrls[entry.document_path] && (
                    <span className="sm:col-span-2">
                      <Link
                        href={documentUrls[entry.document_path]!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2A6478] hover:underline"
                      >
                        View slip: {entry.document_name || "Open document"}
                      </Link>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:min-w-[320px]">
                {projectId && (
                  <div className="rounded-lg border border-[#EAE7E2] bg-white px-3 py-2">
                    <p className="mb-1 text-xs uppercase tracking-widest text-gray-500">Request</p>
                    <div className="flex flex-wrap gap-2 text-sm">
                      <Link
                        href={`/accounts/construction-ledger/${projectId}/entries/${entry.id}`}
                        className="text-[#2A6478] hover:underline"
                      >
                        View
                      </Link>
                      <a
                        href={`/api/accounts/construction-ledger/${projectId}/entries/${entry.id}/pdf`}
                        className="text-[#2A6478] hover:underline"
                      >
                        PDF
                      </a>
                    </div>
                  </div>
                )}
                <form action={reviewConstructionLedgerAction} className="flex-1">
                  <input type="hidden" name="entryId" value={entry.id} />
                  <input type="hidden" name="projectId" value={projectId} />
                  <input type="hidden" name="decision" value="approved" />
                  <input type="hidden" name="returnPath" value={returnPath} />
                  <AdminFormSubmitButton
                    idleText="Approve"
                    pendingText="Approving..."
                    className="h-10 w-full rounded-lg bg-green-700 hover:bg-green-800 text-white text-sm"
                  />
                </form>
                <form action={reviewConstructionLedgerAction} className="flex flex-1 flex-col gap-2">
                  <input type="hidden" name="entryId" value={entry.id} />
                  <input type="hidden" name="projectId" value={projectId} />
                  <input type="hidden" name="decision" value="rejected" />
                  <input type="hidden" name="returnPath" value={returnPath} />
                  <Input
                    name="approval_note"
                    placeholder="Rejection note (optional)"
                    className="h-10 rounded-lg border-[#CEC8BF] bg-white px-3 text-sm shadow-sm"
                  />
                  <AdminFormSubmitButton
                    idleText="Reject"
                    pendingText="Rejecting..."
                    variant="outline"
                    className="h-10 w-full rounded-lg border-red-300 text-red-700 hover:bg-red-50 text-sm"
                  />
                </form>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ManagerReportCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E0DDD9] bg-white p-5">
      <h3 className="text-lg font-medium text-[#1A1A1A]">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{description}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function ManagerStatTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warning" | "success" | "danger";
}) {
  const toneClasses = {
    default: "border-[#EAE7E2] bg-[#FAF9F7]",
    warning: "border-[#FDE68A] bg-[#FFFBEB]",
    success: "border-[#BBF7D0] bg-[#ECFDF3]",
    danger: "border-[#FECACA] bg-[#FEF2F2]",
  }[tone];

  return (
    <div className={`rounded-xl border p-4 ${toneClasses}`}>
      <p className="text-xs uppercase tracking-widest text-gray-500">{label}</p>
      <p className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}
