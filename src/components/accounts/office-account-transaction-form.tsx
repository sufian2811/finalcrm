import Link from "next/link";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  ACCOUNT_TRANSACTION_TYPES,
  COMMON_ACCOUNT_NAMES,
  OFFICE_TRANSACTION_CATEGORIES,
  PAYMENT_MODES,
  accountsFieldClassName,
  accountsSelectClassName,
} from "@/lib/accounts/constants";
import {
  addOfficeAccountTransactionAction,
  updateOfficeAccountTransactionAction,
} from "@/app/(protected)/accounts/transaction-actions";
import type { AccountTransaction } from "@/lib/auth/types";
import { todayIsoDate } from "@/lib/dates";

type OfficeAccountTransactionFormProps = {
  mode?: "create" | "edit";
  transaction?: AccountTransaction;
  documentUrl?: string | null;
  /** Ledgers the entry can be added to. "None" keeps it as an office transaction. */
  ledgers?: Array<{ id: string; project_name: string }>;
  /** Names a payment can be sent to (ledger payees). */
  payees?: Array<{ id: string; name: string }>;
};

export function OfficeAccountTransactionForm({
  mode = "create",
  transaction,
  documentUrl,
  ledgers = [],
  payees = [],
}: OfficeAccountTransactionFormProps) {
  const isEdit = mode === "edit" && transaction;
  const today = todayIsoDate();
  const action = isEdit ? updateOfficeAccountTransactionAction : addOfficeAccountTransactionAction;

  return (
    <form action={action} encType="multipart/form-data" className="space-y-4">
      {isEdit && <input type="hidden" name="transaction_id" value={transaction.id} />}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {!isEdit && (
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-sm text-[#1A1A1A]">Ledger</span>
            <div className="relative">
              <select name="ledger_project_id" defaultValue="none" className={accountsSelectClassName}>
                <option value="none">None (no ledger, office transaction)</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.project_name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
                ▾
              </span>
            </div>
            <span className="text-xs text-gray-500">
              Choose the ledger this entry belongs to, or None for an entry without a ledger. In a ledger,
              Income means a payment sent to an employee, so also choose whom it is paid to.
            </span>
          </label>
        )}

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
          <span className="text-sm text-[#1A1A1A]">Account</span>
          <Input
            name="account_name"
            list="office-account-name-options"
            defaultValue={transaction?.account_name ?? ""}
            placeholder="Optional, e.g. Main Office (leave empty for none)"
            className={accountsFieldClassName}
          />
          <datalist id="office-account-name-options">
            {COMMON_ACCOUNT_NAMES.map((name) => (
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
          <span className="text-sm text-[#1A1A1A]">Amount (PKR) *</span>
          <Input
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            defaultValue={transaction ? Number(transaction.amount) : undefined}
            placeholder="0"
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
              {OFFICE_TRANSACTION_CATEGORIES.map((category) => (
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

        {!isEdit && (
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Payment sent to</span>
            <div className="relative">
              <select name="payee_name" defaultValue="" className={accountsSelectClassName}>
                <option value="">Not a payment to an employee</option>
                {payees.map((payee) => (
                  <option key={payee.id} value={payee.name}>
                    {payee.name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
                ▾
              </span>
            </div>
            <span className="text-xs text-gray-500">
              Needed for Income into a ledger. Add names with “Add payee name” on any ledger page.
            </span>
          </label>
        )}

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
        All amounts are recorded in PKR. Transactions are sent to the manager for approval with the uploaded slip.
      </p>

      <AdminFormSubmitButton
        idleText={isEdit ? "Save changes" : "Submit for manager approval"}
        pendingText={isEdit ? "Saving..." : "Uploading..."}
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
