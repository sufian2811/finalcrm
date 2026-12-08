import { Input } from "@/components/ui/input";
import { HrSection } from "@/components/hr/hr-form-sections";
import { documentKey } from "@/lib/hr/employee-form";

const FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

const FILE_INPUT_CLASS =
  "h-auto rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2 text-sm shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F4F1ED] file:px-3 file:py-1.5 file:text-sm";

type EmployeeDocumentsUploadSectionProps = {
  documents: readonly string[];
  regionLabel: string;
};

export function EmployeeDocumentsUploadSection({
  documents,
  regionLabel,
}: EmployeeDocumentsUploadSectionProps) {
  return (
    <HrSection title={`Upload Documents — ${regionLabel}`}>
      <p className="mb-4 text-sm text-gray-500">
        Upload employee documents such as CNIC, passport, certificates, and other files. You can
        select multiple files for each document type (for example, CNIC front and back).
      </p>
      <div className="space-y-3">
        {documents.map((doc) => {
          const key = documentKey(doc);
          return (
            <div
              key={key}
              className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4"
            >
              <label className="block space-y-2">
                <span className="text-sm font-medium text-[#1A1A1A]">{doc}</span>
                <Input
                  name={`doc_files_${key}`}
                  type="file"
                  multiple
                  accept={FILE_ACCEPT}
                  className={FILE_INPUT_CLASS}
                />
                <span className="text-xs text-gray-500">
                  Optional. PDF, JPG, PNG, or WEBP up to 10 MB per file. Select multiple files if
                  needed.
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </HrSection>
  );
}
