import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  LEDGER_ENTRY_TYPES,
  CONSTRUCTION_CATEGORIES,
  PAID_STATUSES,
  PAYMENT_MODES,
  accountsFieldClassName,
  accountsSelectClassName,
} from "@/lib/accounts/constants";
import { todayIsoDate } from "@/lib/dates";
import {
  addConstructionLedgerAction,
  updateConstructionLedgerAction,
} from "@/app/(protected)/accounts/actions";
import type { ConstructionLedgerEntry } from "@/lib/auth/types";

type ConstructionLedgerFormProps = {
  projectId: string;
  projectName: string;
  siteLocation?: string | null;
  recorderName?: string;
  entry?: ConstructionLedgerEntry;
  /** Names a payment can be sent to. */
  payees?: Array<{ id: string; name: string }>;
};

export function ConstructionLedgerForm({
  projectId,
  projectName,
  siteLocation,
  recorderName,
  entry,
  payees = [],
}: ConstructionLedgerFormProps) {
  const payeeNames = payees.map((payee) => payee.name);
  const currentPayee = entry?.payee_name ?? "";
  if (currentPayee && !payeeNames.includes(currentPayee)) {
    payeeNames.unshift(currentPayee);
  }
  const today = todayIsoDate();
  const editing = Boolean(entry);

  return (
    <form
      action={editing ? updateConstructionLedgerAction : addConstructionLedgerAction}
      encType="multipart/form-data"
      className="space-y-5"
    >
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="project_name" value={projectName} />
      {entry && <input type="hidden" name="entry_id" value={entry.id} />}
      {siteLocation && <input type="hidden" name="site_location" value={siteLocation} />}

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-1">
        <p className="text-sm text-gray-600">
          Adding entry to project: <span className="font-medium text-[#1A1A1A]">{projectName}</span>
        </p>
        {recorderName && (
          <p className="text-sm text-gray-600">
            Will be recorded as{" "}
            <span className="font-medium text-[#2A6478]">Created by {recorderName}</span>
          </p>
        )}
      </div>

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-4">
        <p className="text-xs uppercase tracking-widest text-gray-500">Core Details</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Ledger Date *</span>
            <Input name="ledger_date" type="date" required defaultValue={entry?.ledger_date?.slice(0, 10) || today} className={accountsFieldClassName} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Ledger Type *</span>
            <div className="relative">
              <select name="ledger_type" required defaultValue={entry?.ledger_type ?? "expense"} className={accountsSelectClassName}>
                {LEDGER_ENTRY_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Payment sent to</span>
            <div className="relative">
              <select name="payee_name" defaultValue={currentPayee} className={accountsSelectClassName}>
                <option value="">Choose a name (for payments)</option>
                {payeeNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
            <span className="block text-xs text-gray-500">
              Required for “Payment to employee”. Not in the list? Use “Add payee name”.
            </span>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-4">
        <p className="text-xs uppercase tracking-widest text-gray-500">Financial Details</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Category *</span>
            <div className="relative">
              <select name="category" required defaultValue={entry?.category ?? "material"} className={accountsSelectClassName}>
                {CONSTRUCTION_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Sub-Category</span>
            <Input name="sub_category" placeholder="Optional" defaultValue={entry?.sub_category ?? ""} className={accountsFieldClassName} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Amount (PKR) *</span>
            <Input name="amount" type="number" min="0.01" step="0.01" required defaultValue={entry ? String(entry.amount) : undefined} className={accountsFieldClassName} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Payment Mode *</span>
            <div className="relative">
              <select name="payment_mode" required defaultValue={entry?.payment_mode ?? "cash"} className={accountsSelectClassName}>
                {PAYMENT_MODES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Paid Status *</span>
            <div className="relative">
              <select name="paid_status" required defaultValue={entry?.paid_status ?? "unpaid"} className={accountsSelectClassName}>
                {PAID_STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">▾</span>
            </div>
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-4">
        <p className="text-xs uppercase tracking-widest text-gray-500">Party Details</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Vendor / Contractor Name</span>
            <Input name="vendor_name" placeholder="Vendor or contractor" defaultValue={entry?.vendor_name ?? ""} className={accountsFieldClassName} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Contact Number</span>
            <Input name="contact_number" placeholder="Optional" defaultValue={entry?.contact_number ?? ""} className={accountsFieldClassName} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-[#1A1A1A]">Reference Invoice / Bill No</span>
            <Input name="reference_invoice_no" placeholder="Invoice or bill reference" defaultValue={entry?.reference_invoice_no ?? ""} className={accountsFieldClassName} />
          </label>
        </div>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Description / Remarks</span>
        <Input name="description" placeholder="Additional notes" defaultValue={entry?.description ?? ""} className={accountsFieldClassName} />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Slip / Document {editing ? "(optional replacement)" : "*"}</span>
        <Input
          name="document"
          type="file"
          required={!editing}
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          className="h-auto rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2 text-sm shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F4F1ED] file:px-3 file:py-1.5 file:text-sm"
        />
        <span className="text-xs text-gray-500">
          {editing
            ? "Leave empty to keep the current slip. PDF, JPG, PNG, or WEBP up to 10 MB."
            : "Required for every payment and expense entry. PDF, JPG, PNG, or WEBP up to 10 MB."}
        </span>
      </label>

      <AdminFormSubmitButton
        idleText={editing ? "Save and keep pending" : "Add ledger entry"}
        pendingText="Uploading..."
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
