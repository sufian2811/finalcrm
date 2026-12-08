import { Input } from "@/components/ui/input";

const fieldClassName =
  "h-10 rounded-lg border-[#CEC8BF] bg-white px-3.5 text-sm shadow-sm w-full";

const textareaClassName =
  "min-h-[88px] w-full rounded-lg border border-[#CEC8BF] bg-white px-3.5 py-2.5 text-sm shadow-sm resize-y";

type HrSectionProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
};

export function HrSection({ title, description, children }: HrSectionProps) {
  return (
    <section className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 md:p-5 space-y-4">
      <div>
        <h3 className="text-lg font-medium text-[#1A1A1A]">{title}</h3>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

type HrFieldProps = {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
};

export function HrField({
  label,
  name,
  type = "text",
  required,
  defaultValue,
  placeholder,
  className,
}: HrFieldProps) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      <span className="text-sm text-[#1A1A1A]">
        {label}
        {required ? " *" : ""}
      </span>
      <Input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={fieldClassName}
      />
    </label>
  );
}

type HrTextareaProps = {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
};

export function HrTextarea({
  label,
  name,
  required,
  defaultValue,
  placeholder,
  className,
}: HrTextareaProps) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      <span className="text-sm text-[#1A1A1A]">
        {label}
        {required ? " *" : ""}
      </span>
      <textarea
        name={name}
        required={required}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={textareaClassName}
      />
    </label>
  );
}

type HrSelectProps = {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string;
  options: Array<{ value: string; label: string }>;
  className?: string;
};

export function HrSelect({
  label,
  name,
  required,
  defaultValue,
  options,
  className,
}: HrSelectProps) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      <span className="text-sm text-[#1A1A1A]">
        {label}
        {required ? " *" : ""}
      </span>
      <div className="relative">
        <select
          name={name}
          required={required}
          defaultValue={defaultValue ?? ""}
          className={`${fieldClassName} appearance-none pr-10`}
        >
          <option value="">Select...</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-500">
          ▾
        </span>
      </div>
    </label>
  );
}

type HrRadioGroupProps = {
  label: string;
  name: string;
  options: string[];
  required?: boolean;
  defaultValue?: string;
};

export function HrRadioGroup({ label, name, options, required, defaultValue }: HrRadioGroupProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-[#1A1A1A]">
        {label}
        {required ? " *" : ""}
      </legend>
      <div className="flex flex-wrap gap-4">
        {options.map((option) => (
          <label key={option} className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="radio"
              name={name}
              value={option}
              required={required}
              defaultChecked={defaultValue === option}
              className="h-4 w-4 accent-[#2A6478]"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type DocumentChecklistTableProps = {
  regionLabel: string;
  documents: readonly string[];
};

export function DocumentChecklistTable({ regionLabel, documents }: DocumentChecklistTableProps) {
  return (
    <HrSection title={`Documents Checklist — ${regionLabel}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-[#E0DDD9] text-left text-xs uppercase tracking-widest text-gray-500">
              <th className="py-2 pr-4 font-medium">Document</th>
              <th className="py-2 px-3 font-medium">Submitted</th>
              <th className="py-2 px-3 font-medium">Verified</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const key = doc
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "_")
                .replace(/^_|_$/g, "");
              return (
                <tr key={doc} className="border-b border-[#EAE7E2]">
                  <td className="py-3 pr-4 text-[#1A1A1A]">{doc}</td>
                  <td className="py-3 px-3">
                    <input
                      type="checkbox"
                      name={`doc_${key}_submitted`}
                      className="h-4 w-4 accent-[#2A6478]"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="checkbox"
                      name={`doc_${key}_verified`}
                      className="h-4 w-4 accent-[#2A6478]"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </HrSection>
  );
}

export function SharedEmployeeInfoSection() {
  return (
    <HrSection title="1. Employee Information">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <HrField label="Employee ID" name="employee_id" />
        <HrField label="Joining Date" name="joining_date" type="date" required />
        <div className="md:col-span-2">
          <HrRadioGroup
            label="Employment Type"
            name="employment_type"
            options={["Permanent", "Contract", "Probation", "Internship"]}
          />
        </div>
        <HrField label="Department" name="department" />
        <HrField label="Designation" name="designation" />
        <HrField label="Reporting Manager" name="reporting_manager" />
        <HrField label="Office Location" name="office_location" />
      </div>
    </HrSection>
  );
}

export function SharedPersonalInfoSection() {
  return (
    <HrSection title="2. Personal Information">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <HrField label="Full Name (As per Passport/CNIC)" name="full_name" required />
        <HrField label="Father's Name" name="fathers_name" />
        <HrField label="Mother's Name" name="mothers_name" />
        <HrSelect
          label="Gender"
          name="gender"
          options={[
            { value: "Male", label: "Male" },
            { value: "Female", label: "Female" },
            { value: "Other", label: "Other" },
          ]}
        />
        <HrField label="Date of Birth" name="date_of_birth" type="date" />
        <HrField label="Nationality" name="nationality" />
        <HrSelect
          label="Marital Status"
          name="marital_status"
          options={[
            { value: "Single", label: "Single" },
            { value: "Married", label: "Married" },
            { value: "Divorced", label: "Divorced" },
            { value: "Widowed", label: "Widowed" },
          ]}
        />
        <HrField label="Religion (Optional where applicable)" name="religion" />
        <HrField label="Blood Group" name="blood_group" />
        <HrField label="Personal Email Address" name="personal_email" type="email" />
        <HrField label="Mobile Number" name="mobile_number" required />
        <HrField label="Alternate Contact Number" name="alternate_contact" />
        <HrTextarea label="Current Residential Address" name="current_address" className="md:col-span-2" />
        <HrTextarea label="Permanent Address" name="permanent_address" className="md:col-span-2" />
        <HrField label="Emergency Contact Person" name="emergency_contact_person" />
        <HrField label="Emergency Contact Number" name="emergency_contact_number" />
        <HrField label="Relationship" name="emergency_relationship" />
      </div>
    </HrSection>
  );
}

export function EducationSection() {
  return (
    <HrSection title="Education Details">
      <div className="space-y-4">
        {[0, 1, 2].map((index) => (
          <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-[#E0DDD9] bg-white p-3 md:grid-cols-4">
            <HrField label={`Qualification ${index + 1}`} name={`education_${index}_qualification`} />
            <HrField label="Institute" name={`education_${index}_institute`} />
            <HrField label="Year" name={`education_${index}_year`} />
            <HrField label="Grade" name={`education_${index}_grade`} />
          </div>
        ))}
      </div>
    </HrSection>
  );
}

export function EmploymentHistorySection() {
  return (
    <HrSection title="Employment History">
      <div className="space-y-4">
        {[0, 1, 2].map((index) => (
          <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-[#E0DDD9] bg-white p-3 md:grid-cols-2">
            <HrField label={`Company ${index + 1}`} name={`employment_${index}_company`} />
            <HrField label="Position" name={`employment_${index}_position`} />
            <HrField label="From" name={`employment_${index}_from`} type="date" />
            <HrField label="To" name={`employment_${index}_to`} type="date" />
            <HrTextarea
              label="Reason for Leaving"
              name={`employment_${index}_reason`}
              className="md:col-span-2"
            />
          </div>
        ))}
      </div>
    </HrSection>
  );
}

export function ReferencesSection() {
  return (
    <HrSection title="References">
      <div className="space-y-4">
        {[0, 1].map((index) => (
          <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-[#E0DDD9] bg-white p-3 md:grid-cols-2">
            <p className="md:col-span-2 text-sm font-medium text-[#1A1A1A]">Reference {index + 1}</p>
            <HrField label="Name" name={`reference_${index}_name`} />
            <HrField label="Company" name={`reference_${index}_company`} />
            <HrField label="Position" name={`reference_${index}_position`} />
            <HrField label="Phone" name={`reference_${index}_phone`} />
            <HrField label="Email" name={`reference_${index}_email`} type="email" className="md:col-span-2" />
          </div>
        ))}
      </div>
    </HrSection>
  );
}

export function HrVerificationSection() {
  return (
    <HrSection title="HR Verification">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <HrField label="Documents Verified By" name="documents_verified_by" />
        <HrField label="Verification Date" name="verification_date" type="date" />
        <HrField label="HR Officer Name" name="hr_officer_name" />
        <HrField label="Signature" name="hr_signature" />
      </div>
    </HrSection>
  );
}

export function EmployeeDeclarationSection() {
  return (
    <HrSection title="Employee Declaration">
      <p className="text-sm text-gray-600 leading-relaxed">
        I hereby declare that all information provided is true and correct. I understand that
        providing false information may result in disciplinary action, including termination of
        employment.
      </p>
      <label className="mt-4 flex items-start gap-2 text-sm text-[#1A1A1A]">
        <input type="checkbox" name="declaration_accepted" required className="mt-1 h-4 w-4 accent-[#2A6478]" />
        I accept the above declaration.
      </label>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <HrField label="Employee Name" name="declaration_employee_name" />
        <HrField label="Employee Signature" name="declaration_employee_signature" />
        <HrField label="Date" name="declaration_date" type="date" />
        <HrField label="HR Signature" name="declaration_hr_signature" />
      </div>
    </HrSection>
  );
}
