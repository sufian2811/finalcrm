import type { StatementRange } from "@/lib/accounts/account-pdf-config";
import { buildAccountStatementPdfFilename } from "@/lib/accounts/account-pdf-config";
import { buildAccountStatementPdf } from "@/lib/accounts/accounts-statement-pdf";
import { MANAGER_MODULE_CONFIG } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction } from "@/lib/auth/types";

export function buildUaeStatementPdfFilename(dateFrom: string, dateTo: string) {
  return buildAccountStatementPdfFilename(dateFrom, dateTo, MANAGER_MODULE_CONFIG.uae);
}

export async function buildUaeStatementPdf(
  transactions: AccountTransaction[],
  range: StatementRange,
  options?: { projectName?: string },
): Promise<Buffer> {
  const config = options?.projectName
    ? {
        ...MANAGER_MODULE_CONFIG.uae,
        statementPdfSubtitle: `Accounts UAE • ${options.projectName} Statement`,
      }
    : MANAGER_MODULE_CONFIG.uae;
  return buildAccountStatementPdf(transactions, range, config);
}

