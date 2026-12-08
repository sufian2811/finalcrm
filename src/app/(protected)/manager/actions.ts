"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

export async function reviewTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("manager");
  const transactionId = String(formData.get("transactionId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const approvalNote = String(formData.get("approval_note") ?? "").trim() || null;
  const returnPath = String(formData.get("returnPath") ?? "/manager/dashboard").trim();

  if (!transactionId || !["approved", "rejected"].includes(decision)) {
    redirect(`${returnPath}?error=Invalid%20approval%20request.`);
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from("account_transactions")
    .update({
      status: decision,
      approval_note: approvalNote,
      approved_by: profile.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", transactionId)
    .eq("status", "pending");

  if (error) {
    redirect(`${returnPath}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/accounts-uae/dashboard");
  revalidatePath("/accounts-uae/transactions");
  revalidatePath("/accounts/dashboard");
  revalidatePath("/accounts/transactions");
  revalidatePath("/manager/dashboard");
  revalidatePath("/manager/dashboard/accounts-uae");
  revalidatePath("/manager/dashboard/accounts-pak");
  revalidatePath("/manager/accounts");
  revalidatePath("/manager/transactions");
  revalidatePath("/accounts/dashboard");
  redirect(`${returnPath}?message=${encodeURIComponent(`Transaction ${decision}.`)}`);
}

export async function reviewConstructionLedgerAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("manager");
  const entryId = String(formData.get("entryId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const approvalNote = String(formData.get("approval_note") ?? "").trim() || null;
  const returnPath = String(formData.get("returnPath") ?? "/manager/dashboard/accounts-pak").trim();

  if (!entryId || !["approved", "rejected"].includes(decision)) {
    redirect(`${returnPath}?error=Invalid%20approval%20request.`);
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from("construction_ledger")
    .update({
      status: decision,
      approval_note: approvalNote,
      approved_by: profile.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .eq("status", "pending");

  if (error) {
    redirect(`${returnPath}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/accounts/construction-ledger");
  if (projectId) {
    revalidatePath(`/accounts/construction-ledger/${projectId}`);
    revalidatePath(`/accounts/construction-ledger/${projectId}/entries/${entryId}`);
  }
  revalidatePath("/accounts/transactions");
  revalidatePath("/manager/dashboard");
  revalidatePath("/manager/dashboard/accounts-pak");
  revalidatePath("/manager/accounts");
  redirect(
    `${returnPath}?message=${encodeURIComponent(`Construction ledger entry ${decision}.`)}`,
  );
}
