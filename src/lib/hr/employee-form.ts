export type HrEmployeeRegion = "pakistan" | "uae";

export type DocumentChecklistItem = {
  submitted: boolean;
  verified: boolean;
};

export type HrEmployeeFormData = {
  employee_info: Record<string, string>;
  personal_info: Record<string, string>;
  region_details: Record<string, string>;
  salary_info?: Record<string, string>;
  education: Array<Record<string, string>>;
  employment_history: Array<Record<string, string>>;
  references: Array<Record<string, string>>;
  documents_checklist: Record<string, DocumentChecklistItem>;
  hr_verification: Record<string, string>;
  employee_declaration: Record<string, string>;
};

export const UAE_DOCUMENTS = [
  "Passport Copy",
  "Visa Copy",
  "Emirates ID Copy",
  "Passport Size Photos",
  "Driving License",
  "RERA Card",
  "Labour Card",
  "Educational Certificates",
  "Experience Certificates",
  "Updated CV",
  "Medical Fitness Certificate",
  "Bank IBAN Letter",
  "Offer Letter Signed",
  "Employment Contract Signed",
  "NDA Signed",
  "Code of Conduct Signed",
] as const;

export const PAKISTAN_DOCUMENTS = [
  "CNIC Copy",
  "Passport Copy (if available)",
  "Passport Size Photos",
  "Educational Certificates",
  "Experience Certificates",
  "Updated CV",
  "Police Character Certificate",
  "Driving License",
  "Bank Account Details",
  "Appointment Letter Signed",
  "Employment Agreement",
  "NDA Signed",
  "Tax Documents (NTN, if applicable)",
] as const;

export function documentKey(label: string) {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function regionLabel(region: HrEmployeeRegion) {
  return region === "pakistan" ? "Pakistan" : "UAE (Dubai)";
}

export function parseOptionalDate(value: string) {
  const trimmed = value.trim();
  return trimmed || null;
}

export function parseCheckbox(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

export function parseString(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

export function parseEducationRows(formData: FormData, count = 3) {
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < count; i += 1) {
    const row = {
      qualification: parseString(formData, `education_${i}_qualification`),
      institute: parseString(formData, `education_${i}_institute`),
      year: parseString(formData, `education_${i}_year`),
      grade: parseString(formData, `education_${i}_grade`),
    };
    if (Object.values(row).some(Boolean)) {
      rows.push(row);
    }
  }
  return rows;
}

export function parseEmploymentRows(formData: FormData, count = 3) {
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < count; i += 1) {
    const row = {
      company: parseString(formData, `employment_${i}_company`),
      position: parseString(formData, `employment_${i}_position`),
      from: parseString(formData, `employment_${i}_from`),
      to: parseString(formData, `employment_${i}_to`),
      reason_for_leaving: parseString(formData, `employment_${i}_reason`),
    };
    if (Object.values(row).some(Boolean)) {
      rows.push(row);
    }
  }
  return rows;
}

export function parseReferenceRows(formData: FormData, count = 2) {
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < count; i += 1) {
    const row = {
      name: parseString(formData, `reference_${i}_name`),
      company: parseString(formData, `reference_${i}_company`),
      position: parseString(formData, `reference_${i}_position`),
      phone: parseString(formData, `reference_${i}_phone`),
      email: parseString(formData, `reference_${i}_email`),
    };
    if (Object.values(row).some(Boolean)) {
      rows.push(row);
    }
  }
  return rows;
}

export function parseDocumentChecklist(
  formData: FormData,
  documents: readonly string[],
) {
  const checklist: Record<string, DocumentChecklistItem> = {};
  for (const doc of documents) {
    const key = documentKey(doc);
    const hasUploadedFiles = formData
      .getAll(`doc_files_${key}`)
      .some((entry) => entry instanceof File && entry.size > 0);
    checklist[key] = {
      submitted: parseCheckbox(formData, `doc_${key}_submitted`) || hasUploadedFiles,
      verified: parseCheckbox(formData, `doc_${key}_verified`),
    };
  }
  return checklist;
}

export function getEmployeeDocumentFiles(
  formData: FormData,
  documents: readonly string[],
) {
  const uploads: Array<{
    documentType: string;
    documentLabel: string;
    file: File;
  }> = [];

  for (const doc of documents) {
    const key = documentKey(doc);
    const files = formData
      .getAll(`doc_files_${key}`)
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    for (const file of files) {
      uploads.push({
        documentType: key,
        documentLabel: doc,
        file,
      });
    }
  }

  return uploads;
}

export function parseSharedEmployeeInfo(formData: FormData) {
  return {
    employee_id: parseString(formData, "employee_id"),
    joining_date: parseString(formData, "joining_date"),
    employment_type: parseString(formData, "employment_type"),
    department: parseString(formData, "department"),
    designation: parseString(formData, "designation"),
    reporting_manager: parseString(formData, "reporting_manager"),
    office_location: parseString(formData, "office_location"),
  };
}

export function parseSharedPersonalInfo(formData: FormData) {
  return {
    full_name: parseString(formData, "full_name"),
    fathers_name: parseString(formData, "fathers_name"),
    mothers_name: parseString(formData, "mothers_name"),
    gender: parseString(formData, "gender"),
    date_of_birth: parseString(formData, "date_of_birth"),
    nationality: parseString(formData, "nationality"),
    marital_status: parseString(formData, "marital_status"),
    religion: parseString(formData, "religion"),
    blood_group: parseString(formData, "blood_group"),
    personal_email: parseString(formData, "personal_email"),
    mobile_number: parseString(formData, "mobile_number"),
    alternate_contact: parseString(formData, "alternate_contact"),
    current_address: parseString(formData, "current_address"),
    permanent_address: parseString(formData, "permanent_address"),
    emergency_contact_person: parseString(formData, "emergency_contact_person"),
    emergency_contact_number: parseString(formData, "emergency_contact_number"),
    emergency_relationship: parseString(formData, "emergency_relationship"),
  };
}

export function parseHrVerification(formData: FormData) {
  return {
    documents_verified_by: parseString(formData, "documents_verified_by"),
    verification_date: parseString(formData, "verification_date"),
    hr_officer_name: parseString(formData, "hr_officer_name"),
    hr_signature: parseString(formData, "hr_signature"),
  };
}

export function parseEmployeeDeclaration(formData: FormData) {
  return {
    employee_name: parseString(formData, "declaration_employee_name"),
    employee_signature: parseString(formData, "declaration_employee_signature"),
    declaration_date: parseString(formData, "declaration_date"),
    hr_signature: parseString(formData, "declaration_hr_signature"),
    declaration_accepted: parseCheckbox(formData, "declaration_accepted") ? "yes" : "no",
  };
}

export function parseSalaryInfo(formData: FormData) {
  return {
    basic_salary: parseString(formData, "basic_salary"),
    housing_allowance: parseString(formData, "housing_allowance"),
    transport_allowance: parseString(formData, "transport_allowance"),
    mobile_allowance: parseString(formData, "mobile_allowance"),
    other_allowances: parseString(formData, "other_allowances"),
    commission_structure: parseString(formData, "commission_structure"),
    incentives: parseString(formData, "incentives"),
    other_benefits: parseString(formData, "other_benefits"),
    salary_period: parseString(formData, "salary_period") || "Monthly",
    salary_due_date: parseString(formData, "salary_due_date"),
    salary_notes: parseString(formData, "salary_notes"),
  };
}

export function parseSalaryAmount(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function computeMonthlySalaryTotal(salaryInfo: Record<string, string> | undefined) {
  if (!salaryInfo) {
    return 0;
  }

  return (
    parseSalaryAmount(salaryInfo.basic_salary) +
    parseSalaryAmount(salaryInfo.housing_allowance) +
    parseSalaryAmount(salaryInfo.transport_allowance) +
    parseSalaryAmount(salaryInfo.mobile_allowance) +
    parseSalaryAmount(salaryInfo.other_allowances)
  );
}
