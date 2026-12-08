import Link from "next/link";
import { formatCurrency, labelize } from "@/lib/accounts/constants";
import { formatDisplayDate } from "@/lib/dates";
import type { UnifiedOfficeTransaction } from "@/lib/accounts/unified-office-transactions";
import { profileEmailLabel } from "@/lib/auth/profile-lookup";

type OfficeAccountsTransactionsTableProps = {
  transactions: UnifiedOfficeTransaction[];
  documentUrls: Record<string, string | null>;
  creatorEmails?: Record<string, string>;
  emptyMessage?: string;
};

export function OfficeAccountsTransactionsTable({
  transactions,
  documentUrls,
  creatorEmails = {},
  emptyMessage = "No Pakistan account records found yet.",
}: OfficeAccountsTransactionsTableProps) {
  if (transactions.length === 0) {
    return <p className="text-sm text-gray-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[#EAE7E2]">
      <table className="w-full min-w-[1180px] text-sm">
        <thead>
          <tr className="border-b border-[#E0DDD9] bg-[#FAF9F7] text-left text-xs uppercase tracking-widest text-gray-500">
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Source</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Account / Project</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Amount (PKR)</th>
            <th className="px-4 py-3 font-medium">Description</th>
            <th className="px-4 py-3 font-medium">Created By</th>
            <th className="px-4 py-3 font-medium">Document</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => {
            const documentUrl = transaction.documentPath
              ? documentUrls[transaction.documentPath]
              : null;

            return (
              <tr key={transaction.rowKey} className="border-b border-[#EAE7E2] hover:bg-[#FCFBFA]">
                <td className="px-4 py-3">{formatDisplayDate(transaction.referenceDate)}</td>
                <td className="px-4 py-3">{transaction.sourceLabel}</td>
                <td className="px-4 py-3 capitalize">{transaction.transactionType}</td>
                <td className="px-4 py-3">{transaction.accountName}</td>
                <td className="px-4 py-3 capitalize">
                  {transaction.category ? labelize(transaction.category) : "—"}
                </td>
                <td className="px-4 py-3">{formatCurrency(transaction.amount)}</td>
                <td className="px-4 py-3 max-w-[220px]">
                  <p className="truncate">{transaction.description}</p>
                  {(transaction.vendorName || transaction.referenceNo) && (
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {[transaction.vendorName, transaction.referenceNo].filter(Boolean).join(" • ")}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 max-w-[160px] truncate">
                  {profileEmailLabel(creatorEmails, transaction.createdBy)}
                </td>
                <td className="px-4 py-3">
                  {documentUrl ? (
                    <Link
                      href={documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2A6478] hover:underline"
                    >
                      {transaction.documentName || "View slip"}
                    </Link>
                  ) : (
                    "—"
                  )}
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
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Link href={transaction.viewHref} className="text-[#2A6478] hover:underline">
                      View
                    </Link>
                    {transaction.pdfHref && (
                      <a href={transaction.pdfHref} className="text-[#2A6478] hover:underline">
                        PDF
                      </a>
                    )}
                    {transaction.canEdit && transaction.editHref && (
                      <Link href={transaction.editHref} className="text-[#2A6478] hover:underline">
                        Edit
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
