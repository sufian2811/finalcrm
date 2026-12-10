import Link from "next/link";
import { formatUaeCurrency, labelize } from "@/lib/accounts/constants";
import type { AccountTransaction } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type UaeAccountsTransactionsTableProps = {
  transactions: AccountTransaction[];
  documentUrls: Record<string, string | null>;
  emptyMessage?: string;
};

export function UaeAccountsTransactionsTable({
  transactions,
  documentUrls,
  emptyMessage = "No UAE transactions recorded yet.",
}: UaeAccountsTransactionsTableProps) {
  if (transactions.length === 0) {
    return <p className="text-sm text-gray-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[#EAE7E2]">
      <table className="w-full min-w-[1100px] text-sm">
        <thead>
          <tr className="border-b border-[#E0DDD9] bg-[#FAF9F7] text-left text-xs uppercase tracking-widest text-gray-500">
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Account</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Amount (AED)</th>
            <th className="px-4 py-3 font-medium">Description</th>
            <th className="px-4 py-3 font-medium">Document</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => {
            const documentUrl = transaction.document_path
              ? documentUrls[transaction.document_path]
              : null;
            return (
              <tr key={transaction.id} className="border-b border-[#EAE7E2] hover:bg-[#FCFBFA]">
                <td className="px-4 py-3">{formatDisplayDate(transaction.reference_date)}</td>
                <td className="px-4 py-3 capitalize">{transaction.transaction_type}</td>
                <td className="px-4 py-3">{transaction.account_name || "—"}</td>
                <td className="px-4 py-3 capitalize">{transaction.category ? labelize(transaction.category) : "—"}</td>
                <td className="px-4 py-3">{formatUaeCurrency(Number(transaction.amount))}</td>
                <td className="px-4 py-3 max-w-[220px]">
                  <p className="truncate">{transaction.description}</p>
                  {(transaction.vendor_name || transaction.reference_no) && (
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {[transaction.vendor_name, transaction.reference_no].filter(Boolean).join(" • ")}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  {documentUrl ? (
                    <Link
                      href={documentUrl}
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
                  {transaction.status === "pending" ? (
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/accounts-uae/transactions/${transaction.id}`}
                        className="text-[#2A6478] hover:underline"
                      >
                        View
                      </Link>
                      <Link
                        href={`/accounts-uae/transactions/${transaction.id}/edit`}
                        className="text-[#2A6478] hover:underline"
                      >
                        Edit
                      </Link>
                    </div>
                  ) : (
                    <Link
                      href={`/accounts-uae/transactions/${transaction.id}`}
                      className="text-[#2A6478] hover:underline"
                    >
                      View
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
