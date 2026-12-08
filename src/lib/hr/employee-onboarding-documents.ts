import type { HrEmployeeOnboardingDocument } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";

export const HR_EMPLOYEE_DOCUMENT_SELECT =
  "id,employee_id,document_type,document_label,file_path,file_name,created_at";

export async function fetchHrEmployeeDocuments(employeeId: string) {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("hr_employee_documents")
    .select(HR_EMPLOYEE_DOCUMENT_SELECT)
    .eq("employee_id", employeeId)
    .order("document_label", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<HrEmployeeOnboardingDocument[]>();

  return data ?? [];
}

export function groupHrEmployeeDocuments(documents: HrEmployeeOnboardingDocument[]) {
  const grouped = new Map<string, HrEmployeeOnboardingDocument[]>();

  for (const document of documents) {
    const current = grouped.get(document.document_label) ?? [];
    current.push(document);
    grouped.set(document.document_label, current);
  }

  return grouped;
}
