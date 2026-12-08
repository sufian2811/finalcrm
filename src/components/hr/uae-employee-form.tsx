import {
  DocumentChecklistTable,
  EducationSection,
  EmployeeDeclarationSection,
  EmploymentHistorySection,
  HrField,
  HrSection,
  HrVerificationSection,
  ReferencesSection,
  SharedEmployeeInfoSection,
  SharedPersonalInfoSection,
} from "@/components/hr/hr-form-sections";
import { EmployeeDocumentsUploadSection } from "@/components/hr/employee-documents-upload-section";
import { EmployeeSalarySection } from "@/components/hr/employee-salary-section";
import { HrEmployeeWizardForm } from "@/components/hr/hr-employee-wizard-form";
import { OfferLetterUploadSection } from "@/components/hr/offer-letter-upload-section";
import { UAE_DOCUMENTS } from "@/lib/hr/employee-form";
import { createUaeEmployeeAction } from "@/app/(protected)/hr/actions";

export function UaeEmployeeForm() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E0DDD9] bg-white p-4">
        <p className="text-xs uppercase tracking-[0.25em] text-[#2A6478]">
          HR Employee Information &amp; Document Checklist
        </p>
        <h2 className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">UAE (Dubai) Employee Form</h2>
        <p className="mt-1 text-sm text-gray-500">Real Estate Company</p>
      </div>

      <HrEmployeeWizardForm
        action={createUaeEmployeeAction}
        saveLabel="Save UAE Employee"
        details={
          <>
            <SharedEmployeeInfoSection />
            <SharedPersonalInfoSection />

            <HrSection title="UAE (Dubai) Employee Details — Identity Information">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <HrField label="Passport Number" name="passport_number" />
                <HrField label="Passport Expiry Date" name="passport_expiry" type="date" />
                <HrField label="Emirates ID Number" name="emirates_id_number" />
                <HrField label="Emirates ID Expiry Date" name="emirates_id_expiry" type="date" />
                <HrField label="Visa Number" name="visa_number" />
                <HrField label="Visa Expiry Date" name="visa_expiry" type="date" />
                <HrField label="UID Number" name="uid_number" />
                <HrField label="Labour Card Number (if applicable)" name="labour_card_number" />
                <HrField label="Driving License Number" name="driving_license_number" />
                <HrField label="Driving License Expiry" name="driving_license_expiry" type="date" />
                <HrField label="RERA Broker Card Number (if applicable)" name="rera_card_number" />
                <HrField label="RERA Card Expiry" name="rera_card_expiry" type="date" />
              </div>
            </HrSection>

            <HrSection title="Banking Details">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <HrField label="Bank Name" name="bank_name" />
                <HrField label="Account Name" name="account_name" />
                <HrField label="IBAN Number" name="iban_number" />
                <HrField label="Swift Code" name="swift_code" />
              </div>
            </HrSection>

            <HrSection title="Insurance">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <HrField label="Medical Insurance Provider" name="medical_insurance_provider" />
                <HrField label="Insurance Card Number" name="insurance_card_number" />
                <HrField label="Insurance Expiry" name="insurance_expiry" type="date" />
              </div>
            </HrSection>

            <EducationSection />
            <EmploymentHistorySection />
            <ReferencesSection />
            <HrVerificationSection />
            <EmployeeDeclarationSection />
          </>
        }
        salary={<EmployeeSalarySection region="uae" />}
        documents={
          <>
            <DocumentChecklistTable regionLabel="Dubai (UAE)" documents={UAE_DOCUMENTS} />
            <EmployeeDocumentsUploadSection regionLabel="Dubai (UAE)" documents={UAE_DOCUMENTS} />
            <OfferLetterUploadSection />
          </>
        }
      />
    </div>
  );
}
