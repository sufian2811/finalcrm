import type { ManagerModuleConfig } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction } from "@/lib/auth/types";

export type StatementRange = {
  dateFrom: string;
  dateTo: string;
  label: string;
};

export type AccountPdfConfig = Pick<
  ManagerModuleConfig,
  "pdfHeaderSubtitle" | "statementPdfSubtitle" | "currencyLabel" | "formatAmount" | "transactionFilenamePrefix" | "statementFilenamePrefix"
>;

export function buildAccountTransactionPdfFilename(
  transaction: AccountTransaction,
  config: AccountPdfConfig,
) {
  const suffix = transaction.reference_no
    ? transaction.reference_no.replace(/[^a-zA-Z0-9_-]/g, "_")
    : transaction.id.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${config.transactionFilenamePrefix}-${suffix}-${transaction.reference_date}.pdf`;
}

export function buildAccountStatementPdfFilename(
  dateFrom: string,
  dateTo: string,
  config: AccountPdfConfig,
) {
  return `${config.statementFilenamePrefix}-${dateFrom}-to-${dateTo}.pdf`;
}
