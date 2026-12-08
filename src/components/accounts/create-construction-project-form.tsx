import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { accountsFieldClassName } from "@/lib/accounts/constants";
import { createConstructionProjectAction } from "@/app/(protected)/accounts/actions";

export function CreateConstructionProjectForm() {
  return (
    <form action={createConstructionProjectAction} className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Project Name *</span>
        <Input
          name="project_name"
          required
          placeholder="e.g. Bahria Town Villa Phase 2"
          className={accountsFieldClassName}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Site / Location</span>
        <Input name="site_location" placeholder="Optional site or location" className={accountsFieldClassName} />
      </label>
      <div className="md:col-span-2">
        <AdminFormSubmitButton
          idleText="Create project ledger"
          pendingText="Creating..."
          className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
        />
      </div>
    </form>
  );
}
