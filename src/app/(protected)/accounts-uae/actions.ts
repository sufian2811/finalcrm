"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { PAYMENT_MODES, parseFormNumber, parseFormString } from "@/lib/accounts/constants";
import {
  deleteUaeAccountDocument,
  uploadUaeAccountDocument,
} from "@/lib/accounts/uae-documents";
import { fetchUaeTransactionById } from "@/lib/accounts/uae-transactions";
import { fetchUaeProjectById } from "@/lib/accounts/uae-projects";
import type { AccountTransactionType, PaymentMode } from "@/lib/auth/types";

const VALID_PAYMENT_MODES = new Set(PAYMENT_MODES.map((mode) => mode.value));

const UAE_PATHS = [
  "/accounts-uae/dashboard",
  "/accounts-uae/transactions",
  "/accounts-uae/projects",
  "/accounts-uae/projects/expenses",
  "/manager/dashboard",
  "/manager/accounts",
] as const;

function uaeAccountsRedirect(
  path: string,
  type: "message" | "error",
  text: string,
): never {
  redirect(`${path}?${type}=${encodeURIComponent(text)}`);
}

function revalidateUaeTransactionPaths(transactionId?: string, projectId?: string | null) {
  for (const path of UAE_PATHS) {
    revalidatePath(path);
  }
  if (projectId) {
    revalidatePath(`/accounts-uae/projects/${projectId}`);
    revalidatePath(`/accounts-uae/projects/${projectId}/transactions`);
  }
  if (transactionId) {
    revalidatePath(`/accounts-uae/transactions/${transactionId}`);
    revalidatePath(`/accounts-uae/transactions/${transactionId}/edit`);
  }
}

type ParsedUaeTransaction = {
  transactionType: AccountTransactionType;
  referenceDate: string;
  accountName: string;
  amount: number;
  category: string;
  paymentMode: PaymentMode;
  vendorName: string;
  referenceNo: string;
  notes: string;
  description: string;
};

function parseUaeTransactionForm(formData: FormData): ParsedUaeTransaction {
  return {
    transactionType: parseFormString(formData, "transaction_type") as AccountTransactionType,
    referenceDate: parseFormString(formData, "reference_date"),
    accountName: parseFormString(formData, "account_name"),
    amount: parseFormNumber(formData, "amount"),
    category: parseFormString(formData, "category"),
    paymentMode: parseFormString(formData, "payment_mode") as PaymentMode,
    vendorName: parseFormString(formData, "vendor_name"),
    referenceNo: parseFormString(formData, "reference_no"),
    notes: parseFormString(formData, "notes"),
    description: parseFormString(formData, "description"),
  };
}

function validateUaeTransactionFields(
  fields: ParsedUaeTransaction,
  options: { requireDocument: boolean; hasDocument: boolean },
): string | null {
  if (!["income", "expense"].includes(fields.transactionType)) {
    return "Transaction type must be Income or Expense.";
  }
  if (!fields.referenceDate) {
    return "Date is required.";
  }
  if (!fields.accountName) {
    return "Account is required.";
  }
  if (!VALID_PAYMENT_MODES.has(fields.paymentMode)) {
    return "A valid payment mode is required.";
  }
  if (!fields.category) {
    return "Category is required.";
  }
  if (!fields.amount || fields.amount <= 0) {
    return "A valid AED amount greater than zero is required.";
  }
  if (!fields.description) {
    return "Description is required.";
  }
  if (options.requireDocument && !options.hasDocument) {
    return "Supporting slip or document is required for every UAE transaction.";
  }
  return null;
}

export async function addUaeAccountTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts_uae");
  const fields = parseUaeTransactionForm(formData);
  const projectId = parseFormString(formData, "project_id") || null;
  const document = formData.get("document");
  const hasDocument = document instanceof File && document.size > 0;

  const redirectBase = projectId
    ? `/accounts-uae/projects/${projectId}`
    : "/accounts-uae/dashboard";

  if (projectId) {
    const project = await fetchUaeProjectById(projectId);
    if (!project) {
      uaeAccountsRedirect("/accounts-uae/projects", "error", "Project not found.");
    }
  }

  const validationError = validateUaeTransactionFields(fields, {
    requireDocument: true,
    hasDocument,
  });
  if (validationError) {
    uaeAccountsRedirect(redirectBase, "error", validationError);
  }

  let uploadedDocument: { path: string; name: string };
  try {
    uploadedDocument = await uploadUaeAccountDocument(document as File, profile.id);
  } catch (uploadError) {
    uaeAccountsRedirect(
      redirectBase,
      "error",
      uploadError instanceof Error ? uploadError.message : "Unable to upload document.",
    );
  }

  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("account_transactions")
    .insert({
      transaction_type: fields.transactionType,
      reference_date: fields.referenceDate,
      account_name: fields.accountName,
      amount: fields.amount,
      description: fields.description,
      category: fields.category,
      payment_mode: fields.paymentMode,
      vendor_name: fields.vendorName || null,
      reference_no: fields.referenceNo || null,
      vat_amount: null,
      notes: fields.notes || null,
      accounts_module: "uae",
      uae_project_id: projectId,
      document_path: uploadedDocument.path,
      document_name: uploadedDocument.name,
      status: "pending",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data?.id) {
    uaeAccountsRedirect(redirectBase, "error", error?.message ?? "Unable to save transaction.");
  }

  revalidateUaeTransactionPaths(data.id, projectId);
  uaeAccountsRedirect(
    `/accounts-uae/transactions/${data.id}`,
    "message",
    projectId
      ? "Project transaction submitted for manager approval."
      : "UAE transaction submitted for manager approval.",
  );
}

export async function updateUaeAccountTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts_uae");
  const transactionId = parseFormString(formData, "transaction_id");
  if (!transactionId) {
    uaeAccountsRedirect("/accounts-uae/transactions", "error", "Transaction not found.");
  }

  const existing = await fetchUaeTransactionById(transactionId);
  if (!existing) {
    uaeAccountsRedirect("/accounts-uae/transactions", "error", "Transaction not found.");
  }
  if (existing.status !== "pending") {
    uaeAccountsRedirect(
      `/accounts-uae/transactions/${transactionId}`,
      "error",
      "Only pending transactions can be edited.",
    );
  }

  const fields = parseUaeTransactionForm(formData);
  const document = formData.get("document");
  const hasNewDocument = document instanceof File && document.size > 0;

  const validationError = validateUaeTransactionFields(fields, {
    requireDocument: false,
    hasDocument: hasNewDocument || Boolean(existing.document_path),
  });
  if (validationError) {
    uaeAccountsRedirect(
      `/accounts-uae/transactions/${transactionId}/edit`,
      "error",
      validationError,
    );
  }

  let documentPath = existing.document_path;
  let documentName = existing.document_name;

  if (hasNewDocument) {
    try {
      const uploadedDocument = await uploadUaeAccountDocument(document as File, profile.id);
      if (existing.document_path) {
        await deleteUaeAccountDocument(existing.document_path);
      }
      documentPath = uploadedDocument.path;
      documentName = uploadedDocument.name;
    } catch (uploadError) {
      uaeAccountsRedirect(
        `/accounts-uae/transactions/${transactionId}/edit`,
        "error",
        uploadError instanceof Error ? uploadError.message : "Unable to upload document.",
      );
    }
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from("account_transactions")
    .update({
      transaction_type: fields.transactionType,
      reference_date: fields.referenceDate,
      account_name: fields.accountName,
      amount: fields.amount,
      description: fields.description,
      category: fields.category,
      payment_mode: fields.paymentMode,
      vendor_name: fields.vendorName || null,
      reference_no: fields.referenceNo || null,
      vat_amount: null,
      notes: fields.notes || null,
      document_path: documentPath,
      document_name: documentName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", transactionId)
    .eq("accounts_module", "uae")
    .eq("status", "pending");

  if (error) {
    uaeAccountsRedirect(
      `/accounts-uae/transactions/${transactionId}/edit`,
      "error",
      error.message,
    );
  }

  revalidateUaeTransactionPaths(transactionId, existing.uae_project_id);
  uaeAccountsRedirect(
    `/accounts-uae/transactions/${transactionId}`,
    "message",
    "Pending transaction updated successfully.",
  );
}

export async function createUaeProjectAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts_uae");
  const projectName = parseFormString(formData, "project_name");

  if (!projectName) {
    uaeAccountsRedirect("/accounts-uae/projects", "error", "Project name is required.");
  }

  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("uae_projects")
    .insert({
      project_name: projectName,
      created_by: profile.id,
    })
    .select("id")
    .single();

  const createdProjectId = data?.id;
  if (error || !createdProjectId) {
    uaeAccountsRedirect(
      "/accounts-uae/projects",
      "error",
      error?.message ?? "Unable to create project.",
    );
  }

  revalidatePath("/accounts-uae/projects");
  uaeAccountsRedirect(
    `/accounts-uae/projects/${createdProjectId}`,
    "message",
    "Project created. You can now add income and expense slips for this project.",
  );
}
