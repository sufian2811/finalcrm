import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, labelize } from "@/lib/accounts/constants";
import type { AccountTransaction } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type AccountsTransactionsTableProps = {
  transactions: AccountTransaction[];
  emptyMessage?: string;
};

export function AccountsTransactionsTable({
  transactions,
  emptyMessage = "No transactions recorded yet.",
}: AccountsTransactionsTableProps) {
  if (transactions.length === 0) {
    return <p className="text-sm text-gray-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[#EAE7E2]">
      <Table>
        <TableHeader>
          <TableRow className="bg-[#FAF9F7] hover:bg-[#FAF9F7]">
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Account</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction) => (
            <TableRow key={transaction.id}>
              <TableCell>{formatDisplayDate(transaction.reference_date)}</TableCell>
              <TableCell className="capitalize">{transaction.transaction_type}</TableCell>
              <TableCell>{transaction.account_name || "—"}</TableCell>
              <TableCell>{formatCurrency(Number(transaction.amount))}</TableCell>
              <TableCell>{transaction.category || "—"}</TableCell>
              <TableCell className="max-w-[240px] truncate">{transaction.description}</TableCell>
              <TableCell>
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
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
