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
import { PAKISTAN_DOCUMENTS } from "@/lib/hr/employee-form";
import { createPakistanEmployeeAction } from "@/app/(protected)/hr/actions";

export function PakistanEmployeeForm() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E0DDD9] bg-white p-4">
        <p className="text-xs uppercase tracking-[0.25em] text-[#2A6478]">
          HR Employee Information &amp; Document Checklist
        </p>
        <h2 className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">Pakistan Employee Form</h2>
        <p className="mt-1 text-sm text-gray-500">Real Estate Company</p>
      </div>

      <HrEmployeeWizardForm
        action={createPakistanEmployeeAction}
        saveLabel="Save Pakistan Employee"
        details={
          <>
            <SharedEmployeeInfoSection />
            <SharedPersonalInfoSection />

            <HrSection title="Pakistan Employee Details — Identity Information">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <HrField label="CNIC Number" name="cnic_number" />
                <HrField label="CNIC Expiry" name="cnic_expiry" type="date" />
                <HrField label="Passport Number (if available)" name="passport_number" />
                <HrField label="Passport Expiry" name="passport_expiry" type="date" />
                <HrField label="Driving License Number" name="driving_license_number" />
                <HrField label="Driving License Expiry" name="driving_license_expiry" type="date" />
                <HrField label="NTN Number (if applicable)" name="ntn_number" />
                <HrField label="SECP Registration (if applicable)" name="secp_registration" />
              </div>
            </HrSection>

            <HrSection title="Banking Details">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <HrField label="Bank Name" name="bank_name" />
                <HrField label="Branch" name="bank_branch" />
                <HrField label="Account Title" name="account_title" />
                <HrField label="Account Number" name="account_number" />
                <HrField label="IBAN" name="iban" className="md:col-span-2" />
              </div>
            </HrSection>

            <EducationSection />
            <EmploymentHistorySection />
            <ReferencesSection />
            <HrVerificationSection />
            <EmployeeDeclarationSection />
          </>
        }
        salary={<EmployeeSalarySection region="pakistan" />}
        documents={
          <>
            <DocumentChecklistTable regionLabel="Pakistan" documents={PAKISTAN_DOCUMENTS} />
            <EmployeeDocumentsUploadSection
              regionLabel="Pakistan"
              documents={PAKISTAN_DOCUMENTS}
            />
            <OfferLetterUploadSection />
          </>
        }
      />
    </div>
  );
}
