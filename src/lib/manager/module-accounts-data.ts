import { createAdminClient } from "@/lib/supabase/admin";
import { ACCOUNT_TRANSACTION_SELECT } from "@/lib/accounts/constants";
import { buildOfficeDocumentUrlMap } from "@/lib/accounts/office-documents";
import { buildDocumentUrlMap } from "@/lib/accounts/uae-documents";
import type { ManagerAccountsModuleKey, ManagerModuleConfig } from "@/lib/manager/module-accounts-config";
import { MANAGER_MODULE_CONFIG } from "@/lib/manager/module-accounts-config";
import { fetchPendingConstructionLedgerEntries } from "@/lib/accounts/construction-projects";
import { buildProfileDisplayMap } from "@/lib/auth/profile-lookup";
import type { AccountTransaction, ConstructionLedgerEntry } from "@/lib/auth/types";

export async function fetchAccountTransactionById(transactionId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("account_transactions")
    .select(ACCOUNT_TRANSACTION_SELECT)
    .eq("id", transactionId)
    .maybeSingle<AccountTransaction>();

  return data;
}

export type ManagerModuleAccountsFilters = {
  historyStatus: string;
  historyType: string;
};

export type ManagerModuleAccountsData = {
  config: ManagerModuleConfig;
  pendingTransactions: AccountTransaction[];
  recentHistory: AccountTransaction[];
  moduleTransactions: Pick<AccountTransaction, "transaction_type" | "amount" | "status">[];
  approvedIncome: number;
  approvedExpenses: number;
  approvedBalance: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  profileEmails: Record<string, string>;
  documentUrls: Record<string, string | null>;
  pendingConstructionEntries: ConstructionLedgerEntry[];
};

export async function loadManagerModuleAccountsData(
  moduleKey: ManagerAccountsModuleKey,
  filters: ManagerModuleAccountsFilters,
): Promise<ManagerModuleAccountsData> {
  const config = MANAGER_MODULE_CONFIG[moduleKey];
  const adminClient = createAdminClient();

  let historyQuery = adminClient
    .from("account_transactions")
    .select(ACCOUNT_TRANSACTION_SELECT)
    .eq("accounts_module", config.accountsModule)
    .order("reference_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(25);

  if (filters.historyStatus !== "all") {
    historyQuery = historyQuery.eq("status", filters.historyStatus);
  }
  if (filters.historyType !== "all") {
    historyQuery = historyQuery.eq("transaction_type", filters.historyType);
  }

  const [{ data: pendingRaw }, { data: moduleRaw }, { data: recentHistoryRaw }] = await Promise.all([
    adminClient
      .from("account_transactions")
      .select(ACCOUNT_TRANSACTION_SELECT)
      .eq("accounts_module", config.accountsModule)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .returns<AccountTransaction[]>(),
    adminClient
      .from("account_transactions")
      .select("transaction_type,amount,status")
      .eq("accounts_module", config.accountsModule)
      .returns<Pick<AccountTransaction, "transaction_type" | "amount" | "status">[]>(),
    historyQuery.returns<AccountTransaction[]>(),
  ]);

  const pendingTransactions = pendingRaw ?? [];
  const moduleTransactions = moduleRaw ?? [];
  const recentHistory = recentHistoryRaw ?? [];

  const approvedIncome = moduleTransactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpenses = moduleTransactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const pendingConstructionEntries =
    moduleKey === "office" ? await fetchPendingConstructionLedgerEntries() : [];

  const profileIds = [
    ...pendingTransactions.map((t) => t.created_by),
    ...recentHistory.map((t) => t.created_by),
    ...recentHistory.map((t) => t.approved_by).filter(Boolean) as string[],
    ...pendingConstructionEntries.map((entry) => entry.created_by),
  ];

  const profileEmails = await buildProfileDisplayMap([...new Set(profileIds)]);
  const documentPaths = [
    ...pendingTransactions.map((t) => t.document_path ?? ""),
    ...recentHistory.map((t) => t.document_path ?? ""),
    ...pendingConstructionEntries.map((entry) => entry.document_path ?? ""),
  ];
  const documentUrls =
    moduleKey === "office"
      ? await buildOfficeDocumentUrlMap(documentPaths)
      : await buildDocumentUrlMap(documentPaths);

  return {
    config,
    pendingTransactions,
    recentHistory,
    moduleTransactions,
    approvedIncome,
    approvedExpenses,
    approvedBalance: approvedIncome - approvedExpenses,
    pendingCount: moduleTransactions.filter((t) => t.status === "pending").length,
    approvedCount: moduleTransactions.filter((t) => t.status === "approved").length,
    rejectedCount: moduleTransactions.filter((t) => t.status === "rejected").length,
    profileEmails,
    documentUrls,
    pendingConstructionEntries,
  };
}
