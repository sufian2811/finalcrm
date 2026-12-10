import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, labelize, ledgerTypeLabel } from "@/lib/accounts/constants";
import { formatDisplayDate } from "@/lib/dates";
import { formatConstructionLedgerReference } from "@/lib/accounts/construction-projects";
import { profileDisplayLabel } from "@/lib/auth/profile-lookup";
import type { ConstructionLedgerEntry } from "@/lib/auth/types";

type ConstructionLedgerTableProps = {
  entries: ConstructionLedgerEntry[];
  projectId: string;
  documentUrls?: Record<string, string | null>;
  creatorEmails?: Record<string, string>;
  emptyMessage?: string;
};

export function ConstructionLedgerTable({
  entries,
  projectId,
  documentUrls = {},
  creatorEmails = {},
  emptyMessage = "No ledger entries found for this project.",
}: ConstructionLedgerTableProps) {
  if (entries.length === 0) {
    return <p className="text-sm text-gray-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[#EAE7E2]">
      <Table>
        <TableHeader>
          <TableRow className="bg-[#FAF9F7] hover:bg-[#FAF9F7]">
            <TableHead>Ledger ID</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead>Paid</TableHead>
            <TableHead>Approval</TableHead>
            <TableHead>Paid To</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Created By</TableHead>
            <TableHead>Document</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell>{formatConstructionLedgerReference(entry.ledger_number)}</TableCell>
              <TableCell>{formatDisplayDate(entry.ledger_date)}</TableCell>
              <TableCell>{ledgerTypeLabel(entry.ledger_type)}</TableCell>
              <TableCell>{labelize(entry.category)}</TableCell>
              <TableCell>{formatCurrency(Number(entry.amount))}</TableCell>
              <TableCell>{labelize(entry.payment_mode)}</TableCell>
              <TableCell>{labelize(entry.paid_status)}</TableCell>
              <TableCell>
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                    entry.status === "approved"
                      ? "bg-green-100 text-green-800"
                      : entry.status === "rejected"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {labelize(entry.status)}
                </span>
              </TableCell>
              <TableCell className="max-w-[140px] truncate">{entry.payee_name || "—"}</TableCell>
              <TableCell className="max-w-[140px] truncate">{entry.vendor_name || "—"}</TableCell>
              <TableCell className="max-w-[180px] truncate">{entry.description || "—"}</TableCell>
              <TableCell className="max-w-[140px] truncate">
                {profileDisplayLabel(creatorEmails, entry.created_by)}
              </TableCell>
              <TableCell>
                {entry.document_path && documentUrls[entry.document_path] ? (
                  <Link
                    href={documentUrls[entry.document_path]!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2A6478] hover:underline"
                  >
                    {entry.document_name || "View slip"}
                  </Link>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/accounts/construction-ledger/${projectId}/entries/${entry.id}`}
                    className="text-[#2A6478] hover:underline"
                  >
                    View
                  </Link>
                  {entry.status !== "approved" && (
                    <Link
                      href={`/accounts/construction-ledger/${projectId}/entries/${entry.id}/edit`}
                      className="text-[#2A6478] hover:underline"
                    >
                      Edit
                    </Link>
                  )}
                  <a
                    href={`/api/accounts/construction-ledger/${projectId}/entries/${entry.id}/pdf`}
                    className="text-[#2A6478] hover:underline"
                  >
                    PDF
                  </a>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
