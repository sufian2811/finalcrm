import { Input } from "@/components/ui/input";
import { HrSection } from "@/components/hr/hr-form-sections";

export function OfferLetterUploadSection() {
  return (
    <HrSection title="Offer Letter Upload *">
      <div className="space-y-2">
        <Input
          name="offer_letter"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          className="h-auto rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2 text-sm shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#F4F1ED] file:px-3 file:py-1.5 file:text-sm"
        />
        <p className="text-xs text-gray-500">
          Upload the offer letter before saving the employee. PDF, JPG, PNG, or WEBP up to 10 MB. After
          the employee signs it, upload the signed copy from the employee profile.
        </p>
      </div>
    </HrSection>
  );
}
