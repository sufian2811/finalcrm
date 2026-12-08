"use client";

import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { deleteConstructionProjectAction } from "@/app/(protected)/accounts/actions";

type DeleteConstructionProjectButtonProps = {
  projectId: string;
  projectName: string;
  compact?: boolean;
};

export function DeleteConstructionProjectButton({
  projectId,
  projectName,
  compact = false,
}: DeleteConstructionProjectButtonProps) {
  return (
    <form
      action={deleteConstructionProjectAction}
      onSubmit={(event) => {
        event.stopPropagation();
        const confirmed = window.confirm(
          `Delete "${projectName}" and all its ledger entries? This cannot be undone.`,
        );
        if (!confirmed) {
          event.preventDefault();
        }
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <AdminFormSubmitButton
        idleText={compact ? "Delete" : "Delete project ledger"}
        pendingText="Deleting..."
        variant="outline"
        className={
          compact
            ? "h-8 rounded-md border-[#2A6478] text-[#2A6478] hover:bg-[#FDF2F0] text-xs px-3"
            : "h-10 rounded-lg border-[#2A6478] text-[#2A6478] hover:bg-[#FDF2F0] text-sm"
        }
      />
    </form>
  );
}
