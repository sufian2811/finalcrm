"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { PAYMENT_MODES, parseFormNumber, parseFormString } from "@/lib/accounts/constants";
import {
  deleteOfficeAccountDocument,
  uploadOfficeAccountDocument,
} from "@/lib/accounts/office-documents";
import { fetchOfficeTransactionById } from "@/lib/accounts/office-transactions";
import type { AccountTransactionType, PaymentMode } from "@/lib/auth/types";

const VALID_PAYMENT_MODES = new Set(PAYMENT_MODES.map((mode) => mode.value));

const OFFICE_PATHS = [
  "/accounts/dashboard",
  "/accounts/transactions",
  "/manager/dashboard",
  "/manager/dashboard/accounts-pak",
  "/manager/accounts",
] as const;

function officeAccountsRedirect(
  path: string,
  type: "message" | "error",
  text: string,
): never {
  redirect(`${path}?${type}=${encodeURIComponent(text)}`);
}

function revalidateOfficeTransactionPaths(transactionId?: string) {
  for (const path of OFFICE_PATHS) {
    revalidatePath(path);
  }
  if (transactionId) {
    revalidatePath(`/accounts/transactions/${transactionId}`);
    revalidatePath(`/accounts/transactions/${transactionId}/edit`);
  }
}

type ParsedOfficeTransaction = {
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

function parseOfficeTransactionForm(formData: FormData): ParsedOfficeTransaction {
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

function validateOfficeTransactionFields(
  fields: ParsedOfficeTransaction,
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
    return "A valid PKR amount greater than zero is required.";
  }
  if (!fields.description) {
    return "Description is required.";
  }
  if (options.requireDocument && !options.hasDocument) {
    return "Supporting slip or document is required for every transaction.";
  }
  return null;
}

export async function addOfficeAccountTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const fields = parseOfficeTransactionForm(formData);
  const document = formData.get("document");
  const hasDocument = document instanceof File && document.size > 0;

  const validationError = validateOfficeTransactionFields(fields, {
    requireDocument: true,
    hasDocument,
  });
  if (validationError) {
    officeAccountsRedirect("/accounts/dashboard", "error", validationError);
  }

  let uploadedDocument: { path: string; name: string };
  try {
    uploadedDocument = await uploadOfficeAccountDocument(document as File, profile.id);
  } catch (uploadError) {
    officeAccountsRedirect(
      "/accounts/dashboard",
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
      accounts_module: "office",
      document_path: uploadedDocument.path,
      document_name: uploadedDocument.name,
      status: "pending",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data?.id) {
    officeAccountsRedirect("/accounts/dashboard", "error", error?.message ?? "Unable to save transaction.");
  }

  revalidateOfficeTransactionPaths(data.id);
  officeAccountsRedirect(
    `/accounts/transactions/${data.id}`,
    "message",
    "Transaction submitted for manager approval.",
  );
}

export async function updateOfficeAccountTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const transactionId = parseFormString(formData, "transaction_id");
  if (!transactionId) {
    officeAccountsRedirect("/accounts/transactions", "error", "Transaction not found.");
  }

  const existing = await fetchOfficeTransactionById(transactionId);
  if (!existing) {
    officeAccountsRedirect("/accounts/transactions", "error", "Transaction not found.");
  }
  if (existing.status !== "pending") {
    officeAccountsRedirect(
      `/accounts/transactions/${transactionId}`,
      "error",
      "Only pending transactions can be edited.",
    );
  }

  const fields = parseOfficeTransactionForm(formData);
  const document = formData.get("document");
  const hasNewDocument = document instanceof File && document.size > 0;

  const validationError = validateOfficeTransactionFields(fields, {
    requireDocument: false,
    hasDocument: hasNewDocument || Boolean(existing.document_path),
  });
  if (validationError) {
    officeAccountsRedirect(
      `/accounts/transactions/${transactionId}/edit`,
      "error",
      validationError,
    );
  }

  let documentPath = existing.document_path;
  let documentName = existing.document_name;

  if (hasNewDocument) {
    try {
      const uploadedDocument = await uploadOfficeAccountDocument(document as File, profile.id);
      if (existing.document_path) {
        await deleteOfficeAccountDocument(existing.document_path);
      }
      documentPath = uploadedDocument.path;
      documentName = uploadedDocument.name;
    } catch (uploadError) {
      officeAccountsRedirect(
        `/accounts/transactions/${transactionId}/edit`,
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
    .eq("accounts_module", "office")
    .eq("status", "pending");

  if (error) {
    officeAccountsRedirect(
      `/accounts/transactions/${transactionId}/edit`,
      "error",
      error.message,
    );
  }

  revalidateOfficeTransactionPaths(transactionId);
  officeAccountsRedirect(
    `/accounts/transactions/${transactionId}`,
    "message",
    "Pending transaction updated successfully.",
  );
}
