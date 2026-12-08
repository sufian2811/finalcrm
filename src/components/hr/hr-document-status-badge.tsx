import {
  getHrDocumentStatusMeta,
  hrDocumentStatusClasses,
} from "@/lib/hr/employee-document-status";
import type { HrEmployee } from "@/lib/auth/types";

type HrDocumentStatusBadgeProps = {
  employee: Pick<HrEmployee, "signed_document_path" | "document_status" | "offer_letter_path">;
  showHint?: boolean;
};

export function HrDocumentStatusBadge({ employee, showHint = false }: HrDocumentStatusBadgeProps) {
  const status = getHrDocumentStatusMeta(employee);

  return (
    <div className={`rounded-lg border px-3 py-2 ${hrDocumentStatusClasses(status.tone)}`}>
      <p className="text-sm font-medium">{status.label}</p>
      {showHint && <p className="mt-1 text-xs opacity-90">{status.hint}</p>}
    </div>
  );
}
