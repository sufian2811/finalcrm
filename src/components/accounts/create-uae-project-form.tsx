import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { accountsFieldClassName } from "@/lib/accounts/constants";
import { createUaeProjectAction } from "@/app/(protected)/accounts-uae/actions";

export function CreateUaeProjectForm() {
  return (
    <form action={createUaeProjectAction} className="max-w-md space-y-3">
      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Project Name *</span>
        <Input
          name="project_name"
          required
          placeholder="e.g. Marina Tower Fit-Out"
          className={accountsFieldClassName}
        />
      </label>
      <AdminFormSubmitButton
        idleText="Create project"
        pendingText="Creating..."
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
