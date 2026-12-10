"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AccountTransactionType,
  ConstructionLedgerCategory,
  PaidStatus,
  PaymentMode,
} from "@/lib/auth/types";
import { parseFormNumber, parseFormString } from "@/lib/accounts/constants";
import { constructionLedgerHasApprovalColumns } from "@/lib/accounts/construction-projects";
import {
  LEDGER_APPROVAL_MIGRATION_MESSAGE,
  constructionLedgerHasPayeeColumn,
  tableHasColumn,
} from "@/lib/accounts/construction-ledger-schema";
import { createLedgerPayee } from "@/lib/accounts/ledger-payees";
import { SALARY_SLIP_HR_NAME } from "@/lib/hr/salary-slip-people";
import {
  postSalaryRecordToLinkedLedger,
  setSalaryLedgerProjectId,
} from "@/lib/accounts/salary-ledger";
import {
  deleteOfficeAccountDocument,
  uploadOfficeAccountDocument,
} from "@/lib/accounts/office-documents";

function accountsRedirect(path: string, type: "message" | "error", text: string): never {
  redirect(`${path}?${type}=${encodeURIComponent(text)}`);
}

/** Only same-site paths under /accounts are accepted as a return path. */
function safeAccountsPath(value: string, fallback: string) {
  return value.startsWith("/accounts/") && !value.startsWith("//") ? value : fallback;
}

export async function addAccountTransactionAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");

  const transactionType = parseFormString(formData, "transaction_type") as AccountTransactionType;
  const referenceDate = parseFormString(formData, "reference_date");
  const accountName = parseFormString(formData, "account_name");
  const amount = parseFormNumber(formData, "amount");
  const description = parseFormString(formData, "description");

  if (!["income", "expense"].includes(transactionType)) {
    accountsRedirect("/accounts/dashboard", "error", "Transaction type must be Income or Expense.");
  }
  if (!referenceDate) {
    accountsRedirect("/accounts/dashboard", "error", "Date is required.");
  }
  if (!accountName) {
    accountsRedirect("/accounts/dashboard", "error", "Account is required.");
  }
  if (!amount || amount <= 0) {
    accountsRedirect("/accounts/dashboard", "error", "A valid amount greater than zero is required.");
  }
  if (!description) {
    accountsRedirect("/accounts/dashboard", "error", "Description is required.");
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("account_transactions").insert({
    transaction_type: transactionType,
    reference_date: referenceDate,
    account_name: accountName,
    amount,
    description,
    category: parseFormString(formData, "category") || null,
    accounts_module: "office",
    status: "pending",
    created_by: profile.id,
  });

  if (error) {
    accountsRedirect("/accounts/dashboard", "error", error.message);
  }

  revalidatePath("/accounts/dashboard");
  revalidatePath("/manager/dashboard");
  accountsRedirect("/accounts/dashboard", "message", "Transaction submitted for manager approval.");
}

export async function addSalaryAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const employeeName = parseFormString(formData, "employee_name");
  const amount = parseFormNumber(formData, "amount");
  const salaryStatus = parseFormString(formData, "salary_status");

  if (!employeeName || !amount || amount <= 0) {
    accountsRedirect("/accounts/dashboard", "error", "Employee name and valid amount are required.");
  }
  if (!["due", "ongoing", "paid"].includes(salaryStatus)) {
    accountsRedirect("/accounts/dashboard", "error", "Invalid salary status.");
  }

  // "none" = do not post to any ledger; empty = use the default salary ledger.
  const ledgerChoice = parseFormString(formData, "ledger_project_id");
  const hrName = parseFormString(formData, "hr_name") || SALARY_SLIP_HR_NAME;

  const adminClient = createAdminClient();
  const hasHrName = await tableHasColumn(adminClient, "salary_records", "hr_name");
  const { data: created, error } = await adminClient
    .from("salary_records")
    .insert({
      ...(hasHrName ? { hr_name: hrName } : {}),
      employee_name: employeeName,
      hr_employee_id: parseFormString(formData, "hr_employee_id") || null,
      amount,
      salary_status: salaryStatus,
      period_label: parseFormString(formData, "period_label") || null,
      due_date: parseFormString(formData, "due_date") || null,
      notes: parseFormString(formData, "notes") || null,
      created_by: profile.id,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !created?.id) {
    accountsRedirect("/accounts/dashboard", "error", error?.message ?? "Unable to add salary record.");
  }

  let ledgerMessage = "";
  if (ledgerChoice !== "none") {
    const posted = await postSalaryRecordToLinkedLedger({
      employeeName,
      amount,
      periodLabel: parseFormString(formData, "period_label") || null,
      dueDate: parseFormString(formData, "due_date") || null,
      createdBy: profile.id,
      salaryRecordId: created.id,
      projectId: ledgerChoice || null,
      hrName,
    });
    if (posted.entryId) {
      ledgerMessage = ` Added to the ${posted.projectName} ledger and sent for manager approval.`;
      revalidatePath(`/accounts/construction-ledger/${posted.projectId}`);
      revalidatePath("/manager/accounts");
    } else if (posted.error) {
      ledgerMessage = ` Not added to a ledger: ${posted.error}`;
    }
  }

  revalidatePath("/accounts/dashboard");
  revalidatePath("/manager/dashboard");
  accountsRedirect("/accounts/dashboard", "message", `Salary record added.${ledgerMessage}`);
}

export async function setSalaryLedgerLinkAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const projectId = parseFormString(formData, "project_id") || null;
  const saveError = await setSalaryLedgerProjectId(projectId, profile.id);
  if (saveError) {
    accountsRedirect(
      "/accounts/dashboard",
      "error",
      saveError.includes("accounts_salary_ledger_settings")
        ? "Run the salary ledger SQL migration, then choose a ledger again."
        : saveError,
    );
  }

  // Only new salaries use the default. Existing salaries are not copied into the
  // ledger, so saving a default never floods a ledger with old records.
  revalidatePath("/accounts/dashboard");
  accountsRedirect(
    "/accounts/dashboard",
    "message",
    projectId
      ? "Default salary ledger saved. New salaries will be added to it and sent for approval."
      : "Default salary ledger cleared. Salaries use the Tamana Lab ledger if it exists.",
  );
}

export async function markSalaryPaidAction(formData: FormData) {
  await requireActiveStaffRole("accounts");
  const salaryId = parseFormString(formData, "salaryId");
  if (!salaryId) {
    accountsRedirect("/accounts/dashboard", "error", "Salary ID is required.");
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from("salary_records")
    .update({ salary_status: "paid" })
    .eq("id", salaryId);

  if (error) {
    accountsRedirect("/accounts/dashboard", "error", error.message);
  }

  revalidatePath("/accounts/dashboard");
  revalidatePath("/manager/dashboard");
  accountsRedirect("/accounts/dashboard", "message", "Salary marked as paid.");
}

export async function createConstructionProjectAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const projectName = parseFormString(formData, "project_name");
  const siteLocation = parseFormString(formData, "site_location");

  if (!projectName) {
    accountsRedirect("/accounts/construction-ledger", "error", "Project name is required.");
  }

  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("construction_projects")
    .insert({
      project_name: projectName,
      site_location: siteLocation || null,
      created_by: profile.id,
    })
    .select("id")
    .single();

  const createdProjectId = data?.id;
  if (error || !createdProjectId) {
    accountsRedirect(
      "/accounts/construction-ledger",
      "error",
      error?.message ?? "Unable to create project ledger.",
    );
  }

  revalidatePath("/accounts/construction-ledger");
  revalidatePath(`/accounts/construction-ledger/${createdProjectId}`);
  accountsRedirect(
    `/accounts/construction-ledger/${createdProjectId}`,
    "message",
    "Project ledger created. You can now add expenses and income entries.",
  );
}

export async function addConstructionLedgerAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");

  const projectId = parseFormString(formData, "project_id");
  const projectName = parseFormString(formData, "project_name");
  const ledgerDate = parseFormString(formData, "ledger_date");
  const ledgerType = parseFormString(formData, "ledger_type") as AccountTransactionType;
  const category = parseFormString(formData, "category") as ConstructionLedgerCategory;
  const amount = parseFormNumber(formData, "amount");
  const paymentMode = parseFormString(formData, "payment_mode") as PaymentMode;
  const paidStatus = parseFormString(formData, "paid_status") as PaidStatus;

  if (!projectId) {
    accountsRedirect("/accounts/construction-ledger", "error", "Project is required.");
  }
  if (!projectName) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Project name is required.",
    );
  }
  if (!ledgerDate) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Ledger date is required.",
    );
  }
  if (!["income", "expense"].includes(ledgerType)) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Ledger type must be Income or Expense.",
    );
  }
  if (!["material", "labor", "contractor", "machinery", "miscellaneous"].includes(category)) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "A valid category is required.",
    );
  }
  if (!amount || amount <= 0) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "A valid amount is required.",
    );
  }
  if (!["cash", "bank", "cheque", "online"].includes(paymentMode)) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Payment mode is required.",
    );
  }
  if (!["paid", "partial", "unpaid"].includes(paidStatus)) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Paid status is required.",
    );
  }

  const payeeName = parseFormString(formData, "payee_name");
  if (ledgerType === "income" && !payeeName) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Choose whom the payment is sent to. Use “Add payee name” if the name is not in the list.",
    );
  }

  const document = formData.get("document");
  const hasDocument = document instanceof File && document.size > 0;
  if (!hasDocument) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      "Supporting slip or document is required for every ledger entry.",
    );
  }

  let uploadedDocument: { path: string; name: string };
  try {
    uploadedDocument = await uploadOfficeAccountDocument(document as File, profile.id);
  } catch (uploadError) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      uploadError instanceof Error ? uploadError.message : "Unable to upload document.",
    );
  }

  const adminClient = createAdminClient();
  const [hasApprovalColumns, hasPayeeColumn] = await Promise.all([
    constructionLedgerHasApprovalColumns(adminClient),
    constructionLedgerHasPayeeColumn(adminClient),
  ]);
  if (!hasApprovalColumns) {
    await deleteOfficeAccountDocument(uploadedDocument.path);
    accountsRedirect(`/accounts/construction-ledger/${projectId}`, "error", LEDGER_APPROVAL_MIGRATION_MESSAGE);
  }
  const { error } = await adminClient.from("construction_ledger").insert({
    project_id: projectId,
    project_name: projectName,
    site_location: parseFormString(formData, "site_location") || null,
    ledger_date: ledgerDate,
    ledger_type: ledgerType,
    category,
    sub_category: parseFormString(formData, "sub_category") || null,
    amount,
    payment_mode: paymentMode,
    paid_status: paidStatus,
    vendor_name: parseFormString(formData, "vendor_name") || null,
    contact_number: parseFormString(formData, "contact_number") || null,
    reference_invoice_no: parseFormString(formData, "reference_invoice_no") || null,
    description: parseFormString(formData, "description") || null,
    document_path: uploadedDocument.path,
    document_name: uploadedDocument.name,
    ...(hasPayeeColumn ? { payee_name: ledgerType === "income" ? payeeName : null } : {}),
    // Always pending: a manager approves every ledger entry.
    status: "pending" as const,
    created_by: profile.id,
  });

  if (error) {
    accountsRedirect(`/accounts/construction-ledger/${projectId}`, "error", error.message);
  }

  revalidatePath("/accounts/construction-ledger");
  revalidatePath(`/accounts/construction-ledger/${projectId}`);
  revalidatePath("/accounts/transactions");
  revalidatePath("/manager/dashboard");
  revalidatePath("/manager/dashboard/accounts-pak");
  revalidatePath("/manager/accounts");
  accountsRedirect(
    `/accounts/construction-ledger/${projectId}`,
    "message",
    "Ledger entry submitted for manager approval.",
  );
}

export async function updateConstructionLedgerAction(formData: FormData) {
  await requireActiveStaffRole("accounts");
  const entryId = parseFormString(formData, "entry_id");
  const projectId = parseFormString(formData, "project_id");
  const ledgerDate = parseFormString(formData, "ledger_date");
  const ledgerType = parseFormString(formData, "ledger_type") as AccountTransactionType;
  const category = parseFormString(formData, "category") as ConstructionLedgerCategory;
  const amount = parseFormNumber(formData, "amount");
  const paymentMode = parseFormString(formData, "payment_mode") as PaymentMode;
  const paidStatus = parseFormString(formData, "paid_status") as PaidStatus;
  const returnPath = `/accounts/construction-ledger/${projectId}/entries/${entryId}`;

  if (!entryId || !projectId || !ledgerDate || !amount || amount <= 0) {
    accountsRedirect(returnPath, "error", "Date and a valid amount are required.");
  }

  const payeeName = parseFormString(formData, "payee_name");
  if (ledgerType === "income" && !payeeName) {
    accountsRedirect(returnPath, "error", "Choose whom the payment is sent to.");
  }

  const adminClient = createAdminClient();
  const [hasApprovalColumns, hasPayeeColumn] = await Promise.all([
    constructionLedgerHasApprovalColumns(adminClient),
    constructionLedgerHasPayeeColumn(adminClient),
  ]);
  if (!hasApprovalColumns) {
    accountsRedirect(returnPath, "error", LEDGER_APPROVAL_MIGRATION_MESSAGE);
  }
  const { data: existing } = await adminClient
    .from("construction_ledger")
    .select("id,status,document_path")
    .eq("id", entryId)
    .eq("project_id", projectId)
    .maybeSingle<{ id: string; status?: string; document_path: string | null }>();

  if (!existing) {
    accountsRedirect(`/accounts/construction-ledger/${projectId}`, "error", "Ledger entry not found.");
  }
  if (existing.status === "approved") {
    accountsRedirect(returnPath, "error", "Approved entries cannot be edited.");
  }

  let documentPath = existing.document_path;
  let documentName: string | undefined;
  const document = formData.get("document");
  if (document instanceof File && document.size > 0) {
    try {
      const uploaded = await uploadOfficeAccountDocument(document, (await requireActiveStaffRole("accounts")).profile.id);
      documentPath = uploaded.path;
      documentName = uploaded.name;
    } catch (uploadError) {
      accountsRedirect(
        returnPath,
        "error",
        uploadError instanceof Error ? uploadError.message : "Unable to upload document.",
      );
    }
  }

  const { error } = await adminClient
    .from("construction_ledger")
    .update({
      ledger_date: ledgerDate,
      ledger_type: ledgerType,
      category,
      sub_category: parseFormString(formData, "sub_category") || null,
      amount,
      payment_mode: paymentMode,
      paid_status: paidStatus,
      vendor_name: parseFormString(formData, "vendor_name") || null,
      contact_number: parseFormString(formData, "contact_number") || null,
      reference_invoice_no: parseFormString(formData, "reference_invoice_no") || null,
      description: parseFormString(formData, "description") || null,
      ...(documentName ? { document_path: documentPath, document_name: documentName } : {}),
      ...(hasPayeeColumn ? { payee_name: ledgerType === "income" ? payeeName : null } : {}),
      // Edited (or rejected and corrected) entries go back to the manager.
      status: "pending" as const,
      approval_note: null,
      approved_by: null,
      approved_at: null,
    })
    .eq("id", entryId);

  if (error) {
    accountsRedirect(returnPath, "error", error.message);
  }

  revalidatePath("/accounts/construction-ledger");
  revalidatePath(`/accounts/construction-ledger/${projectId}`);
  revalidatePath(returnPath);
  revalidatePath("/manager/accounts");
  revalidatePath("/manager/dashboard");
  revalidatePath("/manager/dashboard/accounts-pak");
  accountsRedirect(returnPath, "message", "Ledger entry updated and sent for manager approval.");
}

export async function createLedgerPayeeAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("accounts");
  const name = parseFormString(formData, "payee_name").replace(/\s+/g, " ");
  const returnPath = safeAccountsPath(parseFormString(formData, "returnPath"), "/accounts/construction-ledger");

  if (!name) {
    accountsRedirect(returnPath, "error", "Payee name is required.");
  }
  if (name.length > 120) {
    accountsRedirect(returnPath, "error", "Payee name is too long.");
  }

  const createError = await createLedgerPayee(name, profile.id);
  if (createError) {
    accountsRedirect(returnPath, "error", createError);
  }

  revalidatePath(returnPath);
  accountsRedirect(returnPath, "message", `Payee "${name}" added. You can now select it when sending a payment.`);
}

export async function deleteConstructionLedgerAction(formData: FormData) {
  await requireActiveStaffRole("accounts");
  const entryId = parseFormString(formData, "entryId");
  const projectId = parseFormString(formData, "projectId");
  if (!entryId) {
    accountsRedirect("/accounts/construction-ledger", "error", "Entry ID is required.");
  }

  const adminClient = createAdminClient();
  const { data: entry } = await adminClient
    .from("construction_ledger")
    .select("document_path")
    .eq("id", entryId)
    .maybeSingle<{ document_path: string | null }>();

  const { error } = await adminClient.from("construction_ledger").delete().eq("id", entryId);

  if (error) {
    const redirectPath = projectId
      ? `/accounts/construction-ledger/${projectId}`
      : "/accounts/construction-ledger";
    accountsRedirect(redirectPath, "error", error.message);
  }

  if (entry?.document_path) {
    await deleteOfficeAccountDocument(entry.document_path);
  }

  revalidatePath("/accounts/construction-ledger");
  if (projectId) {
    revalidatePath(`/accounts/construction-ledger/${projectId}`);
    accountsRedirect(`/accounts/construction-ledger/${projectId}`, "message", "Ledger entry deleted.");
  }

  accountsRedirect("/accounts/construction-ledger", "message", "Ledger entry deleted.");
}

export async function deleteConstructionProjectAction(formData: FormData) {
  await requireActiveStaffRole("accounts");
  const projectId = parseFormString(formData, "projectId");

  if (!projectId) {
    accountsRedirect("/accounts/construction-ledger", "error", "Project ID is required.");
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("construction_projects").delete().eq("id", projectId);

  if (error) {
    accountsRedirect(
      `/accounts/construction-ledger/${projectId}`,
      "error",
      error.message,
    );
  }

  revalidatePath("/accounts/construction-ledger");
  accountsRedirect(
    "/accounts/construction-ledger",
    "message",
    "Project ledger and all its entries were deleted.",
  );
}
