import type { AccountsModule } from "@/lib/auth/types";
import { formatCurrency, formatUaeCurrency } from "@/lib/accounts/constants";

export type ManagerAccountsModuleKey = "uae" | "office";

export type ManagerModuleConfig = {
  key: ManagerAccountsModuleKey;
  accountsModule: AccountsModule;
  title: string;
  description: string;
  currencyLabel: string;
  pdfHeaderSubtitle: string;
  statementPdfSubtitle: string;
  statementFilenamePrefix: string;
  transactionFilenamePrefix: string;
  dashboardPath: string;
  formatAmount: (value: number) => string;
};

export const MANAGER_MODULE_CONFIG: Record<ManagerAccountsModuleKey, ManagerModuleConfig> = {
  uae: {
    key: "uae",
    accountsModule: "uae",
    title: "Accounts UAE",
    description: "Review UAE account submissions in AED, approve requests, and download branded statements.",
    currencyLabel: "AED",
    pdfHeaderSubtitle: "Accounts UAE • Transaction Voucher",
    statementPdfSubtitle: "Accounts UAE • Account Statement",
    statementFilenamePrefix: "uae-accounts-statement",
    transactionFilenamePrefix: "uae-transaction",
    dashboardPath: "/manager/dashboard/accounts-uae",
    formatAmount: formatUaeCurrency,
  },
  office: {
    key: "office",
    accountsModule: "office",
    title: "Account Pak",
    description: "Review Pakistan office account submissions in PKR, approve requests, and download branded statements.",
    currencyLabel: "PKR",
    pdfHeaderSubtitle: "Account Pak • Transaction Voucher",
    statementPdfSubtitle: "Account Pak • Account Statement",
    statementFilenamePrefix: "pak-accounts-statement",
    transactionFilenamePrefix: "pak-transaction",
    dashboardPath: "/manager/dashboard/accounts-pak",
    formatAmount: formatCurrency,
  },
};

export function getManagerModuleConfig(module: string | undefined): ManagerModuleConfig | null {
  if (module === "uae" || module === "office") {
    return MANAGER_MODULE_CONFIG[module];
  }
  return null;
}
