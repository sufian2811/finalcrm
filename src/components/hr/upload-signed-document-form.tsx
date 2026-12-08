import Link from "next/link";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { uploadSignedEmployeeDocumentAction } from "@/app/(protected)/hr/actions";

type UploadSignedDocumentFormProps = {
  employeeId: string;
  offerLetterUrl?: string | null;
  offerLetterName?: string | null;
};

export function UploadSignedDocumentForm({
  employeeId,
  offerLetterUrl,
  offerLetterName,
}: UploadSignedDocumentFormProps) {
  return (
    <form action={uploadSignedEmployeeDocumentAction} encType="multipart/form-data" className="space-y-4">
      <input type="hidden" name="employee_id" value={employeeId} />

      {offerLetterUrl && (
        <p className="text-sm text-gray-600">
          Original offer letter:{" "}
          <Link href={offerLetterUrl} target="_blank" rel="noopener noreferrer" className="text-[#2A6478] hover:underline">
            {offerLetterName || "View offer letter"}
          </Link>
        </p>
      )}

      <label className="block space-y-1.5">
        <span className="text-sm text-[#1A1A1A]">Signed offer letter / contract *</span>
        <Input
          name="signed_document"
          type="file"
          required
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          className="h-auto rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2 text-sm shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F4F1ED] file:px-3 file:py-1.5 file:text-sm"
        />
        <span className="text-xs text-gray-500">
          Upload the document after the employee has signed it. PDF, JPG, PNG, or WEBP up to 10 MB.
        </span>
      </label>

      <AdminFormSubmitButton
        idleText="Upload signed document"
        pendingText="Uploading..."
        className="h-10 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm md:w-fit md:px-8"
      />
    </form>
  );
}
