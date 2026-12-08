import type { StatementRange } from "@/lib/accounts/account-pdf-config";
import { buildAccountStatementPdfFilename } from "@/lib/accounts/account-pdf-config";
import { buildAccountStatementPdf } from "@/lib/accounts/accounts-statement-pdf";
import { MANAGER_MODULE_CONFIG } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction } from "@/lib/auth/types";

export function buildOfficeStatementPdfFilename(dateFrom: string, dateTo: string) {
  return buildAccountStatementPdfFilename(dateFrom, dateTo, MANAGER_MODULE_CONFIG.office);
}

export async function buildOfficeStatementPdf(
  transactions: AccountTransaction[],
  range: StatementRange,
): Promise<Buffer> {
  return buildAccountStatementPdf(transactions, range, MANAGER_MODULE_CONFIG.office);
}
