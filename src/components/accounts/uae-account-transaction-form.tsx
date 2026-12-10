import Link from "next/link";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  ACCOUNT_TRANSACTION_TYPES,
  PAYMENT_MODES,
  UAE_ACCOUNT_NAMES,
  UAE_TRANSACTION_CATEGORIES,
  accountsFieldClassName,
  accountsSelectClassName,
} from "@/lib/accounts/constants";
import {
  addUaeAccountTransactionAction,
  updateUaeAccountTransactionAction,
} from "@/app/(protected)/accounts-uae/actions";
import type { AccountTransaction } from "@/lib/auth/types";
import { todayIsoDate } from "@/lib/dates";

type UaeAccountTransactionFormProps = {
  mode?: "create" | "edit";
  transaction?: AccountTransaction;
  documentUrl?: string | null;
  projectId?: string;
};

export function UaeAccountTransactionForm({
  mode = "create",
  transaction,
  documentUrl,
  projectId,
}: UaeAccountTransactionFormProps) {
  const isEdit = mode === "edit" && transaction;
  const today = todayIsoDate("Asia/Dubai");
  const action = isEdit ? updateUaeAccountTransactionAction : addUaeAccountTransactionAction;

  return (
    <form action={action} encType="multipart/form-data" className="space-y-4">
      {isEdit && <input type="hidden" name="transaction_id" value={transaction.id} />}
      {projectId && <input type="hidden" name="project_id" value={projectId} />}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Transaction Type *</span>
          <div className="relative">
            <select
              name="transaction_type"
              required
              defaultValue={transaction?.transaction_type ?? "expense"}
              className={accountsSelectClassName}
            >
              {ACCOUNT_TRANSACTION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
              ▾
            </span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Date *</span>
          <Input
            name="reference_date"
            type="date"
            required
            defaultValue={transaction?.reference_date ?? today}
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Account *</span>
          <Input
            name="account_name"
            list="uae-account-name-options"
            required
            defaultValue={transaction?.account_name ?? ""}
            placeholder="e.g. Dubai Bank Account"
            className={accountsFieldClassName}
          />
          <datalist id="uae-account-name-options">
            {UAE_ACCOUNT_NAMES.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Payment Mode *</span>
          <div className="relative">
            <select
              name="payment_mode"
              required
              defaultValue={transaction?.payment_mode ?? "bank"}
              className={accountsSelectClassName}
            >
              {PAYMENT_MODES.map((modeOption) => (
                <option key={modeOption.value} value={modeOption.value}>
                  {modeOption.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
              ▾
            </span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Amount (AED) *</span>
          <Input
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            defaultValue={transaction ? Number(transaction.amount) : undefined}
            placeholder="0.00"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Category *</span>
          <div className="relative">
            <select
              name="category"
              required
              defaultValue={transaction?.category ?? "other"}
              className={accountsSelectClassName}
            >
              {UAE_TRANSACTION_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
              ▾
            </span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Vendor / Payee</span>
          <Input
            name="vendor_name"
            defaultValue={transaction?.vendor_name ?? ""}
            placeholder="Company or person name"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Invoice / Reference No.</span>
          <Input
            name="reference_no"
            defaultValue={transaction?.reference_no ?? ""}
            placeholder="e.g. INV-2026-001"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Description *</span>
          <Input
            name="description"
            required
            defaultValue={transaction?.description ?? ""}
            placeholder="Transaction details"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Additional Notes</span>
          <Input
            name="notes"
            defaultValue={transaction?.notes ?? ""}
            placeholder="Optional internal notes"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">
            Slip / Document {isEdit ? "" : "*"}
          </span>
          {isEdit && transaction.document_name && (
            <p className="text-xs text-gray-500">
              Current file:{" "}
              {documentUrl ? (
                <Link
                  href={documentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2A6478] hover:underline"
                >
                  {transaction.document_name}
                </Link>
              ) : (
                transaction.document_name
              )}
            </p>
          )}
          <Input
            name="document"
            type="file"
            required={!isEdit}
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            className="h-auto rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2 text-sm shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F4F1ED] file:px-3 file:py-1.5 file:text-sm"
          />
          <span className="text-xs text-gray-500">
            {isEdit
              ? "Upload a new file only if you want to replace the current slip. PDF, JPG, PNG, or WEBP up to 10 MB."
              : "Required for every income and expense. PDF, JPG, PNG, or WEBP up to 10 MB."}
          </span>
        </label>
      </div>

      <p className="text-xs text-gray-500">
        All amounts are recorded in AED. Transactions are sent to the manager for approval with the uploaded slip.
      </p>

      <AdminFormSubmitButton
        idleText={isEdit ? "Save changes" : "Submit for manager approval"}
        pendingText={isEdit ? "Saving..." : "Uploading..."}
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
