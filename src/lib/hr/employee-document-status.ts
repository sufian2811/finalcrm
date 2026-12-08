import type { HrEmployee } from "@/lib/auth/types";

export type HrDocumentStatusTone = "warning" | "success" | "neutral";

export function isHrSignedDocumentComplete(
  employee: Pick<HrEmployee, "signed_document_path" | "document_status">,
) {
  return Boolean(employee.signed_document_path) || employee.document_status === "signed_complete";
}

export function getHrDocumentStatusMeta(
  employee: Pick<HrEmployee, "signed_document_path" | "document_status" | "offer_letter_path">,
) {
  if (isHrSignedDocumentComplete(employee)) {
    return {
      label: "Signed document uploaded",
      hint: "Employee onboarding document is complete.",
      tone: "success" as const,
    };
  }

  if (employee.offer_letter_path) {
    return {
      label: "Awaiting signed document",
      hint: "Upload the signed offer letter after the employee signs it.",
      tone: "warning" as const,
    };
  }

  return {
    label: "Documents pending",
    hint: "Offer letter or signed document not uploaded yet.",
    tone: "neutral" as const,
  };
}

export function hrDocumentStatusClasses(tone: HrDocumentStatusTone) {
  switch (tone) {
    case "success":
      return "border-green-200 bg-green-50 text-green-800";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-900";
    default:
      return "border-[#EAE7E2] bg-[#FAF9F7] text-gray-700";
  }
}
