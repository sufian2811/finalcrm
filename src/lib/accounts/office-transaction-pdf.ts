import { buildAccountTransactionPdfFilename } from "@/lib/accounts/account-pdf-config";
import { buildAccountTransactionPdf } from "@/lib/accounts/account-transaction-pdf";
import { MANAGER_MODULE_CONFIG } from "@/lib/manager/module-accounts-config";
import type { AccountTransaction } from "@/lib/auth/types";

export function buildOfficeTransactionPdfFilename(transaction: AccountTransaction) {
  return buildAccountTransactionPdfFilename(transaction, MANAGER_MODULE_CONFIG.office);
}

export async function buildOfficeTransactionPdf(transaction: AccountTransaction): Promise<Buffer> {
  return buildAccountTransactionPdf(transaction, MANAGER_MODULE_CONFIG.office);
}
