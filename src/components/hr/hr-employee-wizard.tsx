import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { HrOnboardingForm } from "@/components/hr/hr-onboarding-form";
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
import { HrEmployeeStepIndicator } from "@/components/hr/hr-employee-step-indicator";
import { OfferLetterUploadSection } from "@/components/hr/offer-letter-upload-section";
import {
  completeEmployeeOnboardingAction,
  saveEmployeeDetailsStepAction,
  saveEmployeeSalaryStepAction,
} from "@/app/(protected)/hr/actions";
import type { HrEmployeeFormTab } from "@/lib/hr/employee-onboarding";
import { PAKISTAN_DOCUMENTS, UAE_DOCUMENTS, type HrEmployeeRegion } from "@/lib/hr/employee-form";

type HrEmployeeWizardProps = {
  region: HrEmployeeRegion;
  step: HrEmployeeFormTab;
  employeeId?: string;
  hasSalary?: boolean;
  salaryDefaults?: Record<string, string>;
};

function RegionIdentitySection({ region }: { region: HrEmployeeRegion }) {
  if (region === "pakistan") {
    return (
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
    );
  }

  return (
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
  );
}

function RegionBankingSection({ region }: { region: HrEmployeeRegion }) {
  if (region === "pakistan") {
    return (
      <HrSection title="Banking Details">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <HrField label="Bank Name" name="bank_name" />
          <HrField label="Branch" name="bank_branch" />
          <HrField label="Account Title" name="account_title" />
          <HrField label="Account Number" name="account_number" />
          <HrField label="IBAN" name="iban" className="md:col-span-2" />
        </div>
      </HrSection>
    );
  }

  return (
    <>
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
    </>
  );
}

export function HrEmployeeWizard({
  region,
  step,
  employeeId,
  hasSalary,
  salaryDefaults,
}: HrEmployeeWizardProps) {
  const documents = region === "pakistan" ? PAKISTAN_DOCUMENTS : UAE_DOCUMENTS;
  const regionLabel = region === "pakistan" ? "Pakistan" : "UAE (Dubai)";

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E0DDD9] bg-white p-4">
        <p className="text-xs uppercase tracking-[0.25em] text-[#2A6478]">
          HR Employee Onboarding
        </p>
        <h2 className="mt-2 text-2xl tracking-tight text-[#1A1A1A]">
          {region === "pakistan" ? "Pakistan Employee Form" : "UAE (Dubai) Employee Form"}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Save each section to continue. Complete all three steps to finish onboarding.
        </p>
      </div>

      <HrEmployeeStepIndicator activeStep={step} employeeId={employeeId} hasSalary={hasSalary} />

      {step === "details" && (
        <HrOnboardingForm action={saveEmployeeDetailsStepAction}>
          <input type="hidden" name="employee_region" value={region} />
          {employeeId && <input type="hidden" name="hr_employee_id" value={employeeId} />}

          <SharedEmployeeInfoSection />
          <SharedPersonalInfoSection />
          <RegionIdentitySection region={region} />
          <RegionBankingSection region={region} />
          <EducationSection />
          <EmploymentHistorySection />
          <ReferencesSection />
          <HrVerificationSection />
          <EmployeeDeclarationSection />

          <div className="flex justify-end border-t border-[#EAE7E2] pt-4">
            <AdminFormSubmitButton
              idleText="Save & Continue to Salary"
              pendingText="Saving..."
              className="h-11 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm px-8"
            />
          </div>
        </HrOnboardingForm>
      )}

      {step === "salary" && employeeId && (
        <HrOnboardingForm action={saveEmployeeSalaryStepAction}>
          <input type="hidden" name="employee_region" value={region} />
          <input type="hidden" name="hr_employee_id" value={employeeId} />

          <EmployeeSalarySection region={region} defaults={salaryDefaults} />

          <div className="flex justify-end border-t border-[#EAE7E2] pt-4">
            <AdminFormSubmitButton
              idleText="Save & Continue to Documents"
              pendingText="Saving..."
              className="h-11 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm px-8"
            />
          </div>
        </HrOnboardingForm>
      )}

      {step === "documents" && employeeId && (
        <HrOnboardingForm action={completeEmployeeOnboardingAction} preventEnterSubmit>
          <input type="hidden" name="employee_region" value={region} />
          <input type="hidden" name="hr_employee_id" value={employeeId} />

          <DocumentChecklistTable regionLabel={regionLabel} documents={documents} />
          <EmployeeDocumentsUploadSection regionLabel={regionLabel} documents={documents} />
          <OfferLetterUploadSection />

          <div className="flex justify-end border-t border-[#EAE7E2] pt-4">
            <AdminFormSubmitButton
              idleText="Complete Employee"
              pendingText="Uploading..."
              className="h-11 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm px-8"
            />
          </div>
        </HrOnboardingForm>
      )}
    </div>
  );
}
