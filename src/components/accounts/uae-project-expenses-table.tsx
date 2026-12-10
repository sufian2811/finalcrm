import Link from "next/link";
import { formatUaeCurrency, labelize } from "@/lib/accounts/constants";
import type { AccountTransaction } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type UaeProjectExpenseRow = Pick<
  AccountTransaction,
  | "id"
  | "reference_date"
  | "amount"
  | "account_name"
  | "category"
  | "description"
  | "document_path"
  | "document_name"
  | "vendor_name"
  | "reference_no"
  | "status"
  | "uae_project_id"
>;

type UaeProjectExpensesTableProps = {
  expenses: UaeProjectExpenseRow[];
  projectNames: Record<string, string>;
  documentUrls: Record<string, string | null>;
  emptyMessage?: string;
};

export function UaeProjectExpensesTable({
  expenses,
  projectNames,
  documentUrls,
  emptyMessage = "No project expenses recorded yet.",
}: UaeProjectExpensesTableProps) {
  if (expenses.length === 0) {
    return <p className="text-sm text-gray-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[#EAE7E2]">
      <table className="w-full min-w-[1200px] text-sm">
        <thead>
          <tr className="border-b border-[#E0DDD9] bg-[#FAF9F7] text-left text-xs uppercase tracking-widest text-gray-500">
            <th className="px-4 py-3 font-medium">#</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Project</th>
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
          {expenses.map((expense, index) => {
            const documentUrl = expense.document_path ? documentUrls[expense.document_path] : null;
            const projectName = expense.uae_project_id
              ? projectNames[expense.uae_project_id] ?? "Unknown project"
              : "—";

            return (
              <tr key={expense.id} className="border-b border-[#EAE7E2] hover:bg-[#FCFBFA]">
                <td className="px-4 py-3 text-gray-500">{index + 1}</td>
                <td className="px-4 py-3">{formatDisplayDate(expense.reference_date)}</td>
                <td className="px-4 py-3 font-medium">{projectName}</td>
                <td className="px-4 py-3">{expense.account_name || "—"}</td>
                <td className="px-4 py-3 capitalize">
                  {expense.category ? labelize(expense.category) : "—"}
                </td>
                <td className="px-4 py-3">{formatUaeCurrency(Number(expense.amount))}</td>
                <td className="px-4 py-3 max-w-[220px]">
                  <p className="truncate">{expense.description}</p>
                  {(expense.vendor_name || expense.reference_no) && (
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {[expense.vendor_name, expense.reference_no].filter(Boolean).join(" • ")}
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
                      {expense.document_name || "View slip"}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                      expense.status === "approved"
                        ? "bg-green-100 text-green-800"
                        : expense.status === "rejected"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {labelize(expense.status)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/accounts-uae/transactions/${expense.id}`}
                    className="text-[#2A6478] hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
