import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { accountsFieldClassName } from "@/lib/accounts/constants";
import { createLedgerPayeeAction } from "@/app/(protected)/accounts/actions";

type AddLedgerPayeeFormProps = {
  returnPath: string;
  payees: Array<{ id: string; name: string }>;
};

/** "Add payee name": the people a ledger payment can be sent to. */
export function AddLedgerPayeeForm({ returnPath, payees }: AddLedgerPayeeFormProps) {
  return (
    <div className="space-y-3">
      <form action={createLedgerPayeeAction} className="flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="returnPath" value={returnPath} />
        <Input
          name="payee_name"
          required
          maxLength={120}
          placeholder="Employee or person name"
          className={accountsFieldClassName}
        />
        <AdminFormSubmitButton
          idleText="Add payee name"
          pendingText="Adding..."
          className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm sm:w-fit sm:px-6"
        />
      </form>
      <p className="text-xs text-gray-500">
        {payees.length === 0
          ? "No payee names yet."
          : `Payees: ${payees.map((payee) => payee.name).join(", ")}`}
      </p>
    </div>
  );
}
