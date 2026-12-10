import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  ACCOUNT_TRANSACTION_TYPES,
  COMMON_ACCOUNT_NAMES,
  accountsFieldClassName,
  accountsSelectClassName,
} from "@/lib/accounts/constants";
import { addAccountTransactionAction } from "@/app/(protected)/accounts/actions";
import { todayIsoDate } from "@/lib/dates";

export function AccountTransactionForm() {
  const today = todayIsoDate();

  return (
    <form action={addAccountTransactionAction} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Transaction Type *</span>
          <div className="relative">
            <select
              name="transaction_type"
              required
              defaultValue="expense"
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
          <Input name="reference_date" type="date" required defaultValue={today} className={accountsFieldClassName} />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Account *</span>
          <Input
            name="account_name"
            list="account-name-options"
            required
            placeholder="e.g. Main Office, Petty Cash"
            className={accountsFieldClassName}
          />
          <datalist id="account-name-options">
            {COMMON_ACCOUNT_NAMES.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Amount (PKR) *</span>
          <Input
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="0.00"
            className={accountsFieldClassName}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-[#1A1A1A]">Category</span>
          <Input name="category" placeholder="Optional sub-classification" className={accountsFieldClassName} />
        </label>

        <label className="block space-y-1.5 md:col-span-2">
          <span className="text-sm text-[#1A1A1A]">Description *</span>
          <Input
            name="description"
            required
            placeholder="Transaction details"
            className={accountsFieldClassName}
          />
        </label>
      </div>

      <p className="text-xs text-gray-500">
        All account transactions require manager approval before affecting the balance.
      </p>

      <AdminFormSubmitButton
        idleText="Submit transaction"
        pendingText="Submitting..."
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
