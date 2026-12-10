import type { LedgerPayee } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

export const LEDGER_PAYEES_MIGRATION_MESSAGE =
  "Run the Account Pak SQL migration (20261210100000_accounts_pak_ledger_updates.sql) before adding payee names.";

/** Names a ledger payment can be sent to, A to Z. Empty until the migration is run. */
export async function fetchLedgerPayees(): Promise<LedgerPayee[]> {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("ledger_payees")
    .select("id,name,created_by,created_at")
    .order("name", { ascending: true })
    .returns<LedgerPayee[]>();

  if (error) {
    return [];
  }
  return data ?? [];
}

export async function createLedgerPayee(name: string, createdBy: string) {
  const adminClient = createAdminClient();
  const { error } = await adminClient.from("ledger_payees").insert({ name, created_by: createdBy });
  if (!error) return null;
  if (error.code === "23505") return `"${name}" is already in the payee list.`;
  if (error.message.includes("ledger_payees")) return LEDGER_PAYEES_MIGRATION_MESSAGE;
  return error.message;
}
