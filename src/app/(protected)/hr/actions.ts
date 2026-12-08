"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  deleteHrEmployeeDocument,
  uploadHrEmployeeDocument,
} from "@/lib/hr/employee-documents";
import type { HrEmployeeFormData, HrEmployeeRegion } from "@/lib/hr/employee-form";
import {
  PAKISTAN_DOCUMENTS,
  UAE_DOCUMENTS,
  getEmployeeDocumentFiles,
  parseDocumentChecklist,
  parseEducationRows,
  parseEmployeeDeclaration,
  parseEmploymentRows,
  parseHrVerification,
  parseOptionalDate,
  parseReferenceRows,
  parseSalaryInfo,
  parseSharedEmployeeInfo,
  parseSharedPersonalInfo,
  parseString,
  parseSalaryAmount,
  computeMonthlySalaryTotal,
  regionLabel,
} from "@/lib/hr/employee-form";
import { resolveBonusAmount, type SalarySlipBonusMode } from "@/lib/hr/salary-slip-calculations";
import { onboardingRedirectPath } from "@/lib/hr/employee-onboarding";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseHrEmployeeRecordId(formData: FormData) {
  const value = parseString(formData, "hr_employee_id");
  return UUID_PATTERN.test(value) ? value : "";
}

function buildPakistanFormData(formData: FormData): HrEmployeeFormData {
  return {
    employee_info: parseSharedEmployeeInfo(formData),
    personal_info: parseSharedPersonalInfo(formData),
    region_details: {
      cnic_number: parseString(formData, "cnic_number"),
      cnic_expiry: parseString(formData, "cnic_expiry"),
      passport_number: parseString(formData, "passport_number"),
      passport_expiry: parseString(formData, "passport_expiry"),
      driving_license_number: parseString(formData, "driving_license_number"),
      driving_license_expiry: parseString(formData, "driving_license_expiry"),
      ntn_number: parseString(formData, "ntn_number"),
      secp_registration: parseString(formData, "secp_registration"),
      bank_name: parseString(formData, "bank_name"),
      bank_branch: parseString(formData, "bank_branch"),
      account_title: parseString(formData, "account_title"),
      account_number: parseString(formData, "account_number"),
      iban: parseString(formData, "iban"),
    },
    salary_info: parseSalaryInfo(formData),
    education: parseEducationRows(formData),
    employment_history: parseEmploymentRows(formData),
    references: parseReferenceRows(formData),
    documents_checklist: parseDocumentChecklist(formData, PAKISTAN_DOCUMENTS),
    hr_verification: parseHrVerification(formData),
    employee_declaration: parseEmployeeDeclaration(formData),
  };
}

function buildUaeFormData(formData: FormData): HrEmployeeFormData {
  return {
    employee_info: parseSharedEmployeeInfo(formData),
    personal_info: parseSharedPersonalInfo(formData),
    region_details: {
      passport_number: parseString(formData, "passport_number"),
      passport_expiry: parseString(formData, "passport_expiry"),
      emirates_id_number: parseString(formData, "emirates_id_number"),
      emirates_id_expiry: parseString(formData, "emirates_id_expiry"),
      visa_number: parseString(formData, "visa_number"),
      visa_expiry: parseString(formData, "visa_expiry"),
      uid_number: parseString(formData, "uid_number"),
      labour_card_number: parseString(formData, "labour_card_number"),
      driving_license_number: parseString(formData, "driving_license_number"),
      driving_license_expiry: parseString(formData, "driving_license_expiry"),
      rera_card_number: parseString(formData, "rera_card_number"),
      rera_card_expiry: parseString(formData, "rera_card_expiry"),
      bank_name: parseString(formData, "bank_name"),
      account_name: parseString(formData, "account_name"),
      iban_number: parseString(formData, "iban_number"),
      swift_code: parseString(formData, "swift_code"),
      medical_insurance_provider: parseString(formData, "medical_insurance_provider"),
      insurance_card_number: parseString(formData, "insurance_card_number"),
      insurance_expiry: parseString(formData, "insurance_expiry"),
    },
    salary_info: parseSalaryInfo(formData),
    education: parseEducationRows(formData),
    employment_history: parseEmploymentRows(formData),
    references: parseReferenceRows(formData),
    documents_checklist: parseDocumentChecklist(formData, UAE_DOCUMENTS),
    hr_verification: parseHrVerification(formData),
    employee_declaration: parseEmployeeDeclaration(formData),
  };
}

async function saveEmployeeOnboardingDocuments(
  employeeId: string,
  formData: FormData,
  documents: readonly string[],
  userId: string,
) {
  const uploads = getEmployeeDocumentFiles(formData, documents);
  if (uploads.length === 0) {
    return;
  }

  const adminClient = createAdminClient();
  const uploadedPaths: string[] = [];
  const rows: Array<{
    employee_id: string;
    document_type: string;
    document_label: string;
    file_path: string;
    file_name: string;
  }> = [];

  for (const upload of uploads) {
    const uploaded = await uploadHrEmployeeDocument(
      upload.file,
      userId,
      `onboarding/${upload.documentType}`,
    );
    uploadedPaths.push(uploaded.path);
    rows.push({
      employee_id: employeeId,
      document_type: upload.documentType,
      document_label: upload.documentLabel,
      file_path: uploaded.path,
      file_name: uploaded.name,
    });
  }

  const { error } = await adminClient.from("hr_employee_documents").insert(rows);
  if (error) {
    for (const path of uploadedPaths) {
      await deleteHrEmployeeDocument(path);
    }
    throw new Error(error.message);
  }
}

async function saveEmployeeSalaryRecord(
  employeeId: string,
  employeeName: string,
  region: HrEmployeeRegion,
  salaryInfo: HrEmployeeFormData["salary_info"],
  createdBy: string,
) {
  const monthlyTotal = computeMonthlySalaryTotal(salaryInfo);
  if (!monthlyTotal || monthlyTotal <= 0) {
    throw new Error("A valid monthly salary total is required.");
  }

  if (!salaryInfo?.salary_due_date) {
    throw new Error("First salary due date is required.");
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("salary_records").insert({
    employee_name: employeeName,
    hr_employee_id: employeeId,
    amount: monthlyTotal,
    salary_status: "due",
    period_label: salaryInfo.salary_period || "Monthly",
    due_date: parseOptionalDate(salaryInfo.salary_due_date),
    notes: salaryInfo.salary_notes
      ? `${salaryInfo.salary_notes} (${regionLabel(region)})`
      : `Employee onboarding salary (${regionLabel(region)})`,
    created_by: createdBy,
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function saveEmployee(
  region: HrEmployeeRegion,
  formData: FormData,
  payload: HrEmployeeFormData,
) {
  const { profile } = await requireActiveStaffRole("hr");
  const personal = payload.personal_info;
  const employeeInfo = payload.employee_info;
  const offerLetter = formData.get("offer_letter");

  const fullName = personal.full_name;
  const mobile = personal.mobile_number;

  if (!fullName || !mobile) {
    redirect(`/hr/employees/new/${region}?error=Full%20name%20and%20mobile%20number%20are%20required.`);
  }

  if (payload.employee_declaration.declaration_accepted !== "yes") {
    redirect(`/hr/employees/new/${region}?error=Employee%20declaration%20must%20be%20accepted.`);
  }

  if (!(offerLetter instanceof File) || offerLetter.size === 0) {
    redirect(`/hr/employees/new/${region}?error=Offer%20letter%20upload%20is%20required.`);
  }

  const monthlySalary = computeMonthlySalaryTotal(payload.salary_info);
  if (!monthlySalary || monthlySalary <= 0) {
    redirect(`/hr/employees/new/${region}?error=Monthly%20salary%20is%20required.%20Fill%20in%20the%20Salary%20tab.`);
  }

  if (!payload.salary_info?.salary_due_date) {
    redirect(`/hr/employees/new/${region}?error=First%20salary%20due%20date%20is%20required.%20Fill%20in%20the%20Salary%20tab.`);
  }

  let uploadedOfferLetter: { path: string; name: string };
  try {
    uploadedOfferLetter = await uploadHrEmployeeDocument(offerLetter, profile.id, "offer-letters");
  } catch (uploadError) {
    redirect(
      `/hr/employees/new/${region}?error=${encodeURIComponent(
        uploadError instanceof Error ? uploadError.message : "Unable to upload offer letter.",
      )}`,
    );
  }

  const adminClient = createAdminClient();
  const cnic =
    region === "pakistan"
      ? payload.region_details.cnic_number || null
      : null;

  const { data, error } = await adminClient
    .from("hr_employees")
    .insert({
      employee_region: region,
      company_employee_id: employeeInfo.employee_id || null,
      full_name: fullName,
      email: personal.personal_email || null,
      phone: mobile,
      department: employeeInfo.department || null,
      position: employeeInfo.designation || null,
      designation: employeeInfo.designation || null,
      join_date: parseOptionalDate(employeeInfo.joining_date),
      cnic,
      notes: null,
      form_data: payload,
      offer_letter_path: uploadedOfferLetter.path,
      offer_letter_name: uploadedOfferLetter.name,
      document_status: "awaiting_signed_copy",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data?.id) {
    await deleteHrEmployeeDocument(uploadedOfferLetter.path);
    redirect(`/hr/employees/new/${region}?error=${encodeURIComponent(error?.message ?? "Unable to save employee.")}`);
  }

  const documentList = region === "pakistan" ? PAKISTAN_DOCUMENTS : UAE_DOCUMENTS;
  try {
    await saveEmployeeOnboardingDocuments(data.id, formData, documentList, profile.id);
  } catch (documentError) {
    await adminClient.from("hr_employees").delete().eq("id", data.id);
    await deleteHrEmployeeDocument(uploadedOfferLetter.path);
    redirect(
      `/hr/employees/new/${region}?error=${encodeURIComponent(
        documentError instanceof Error ? documentError.message : "Unable to upload employee documents.",
      )}`,
    );
  }

  try {
    await saveEmployeeSalaryRecord(
      data.id,
      fullName,
      region,
      payload.salary_info,
      profile.id,
    );
  } catch (salaryError) {
    await adminClient.from("hr_employee_documents").delete().eq("employee_id", data.id);
    await adminClient.from("hr_employees").delete().eq("id", data.id);
    await deleteHrEmployeeDocument(uploadedOfferLetter.path);
    redirect(
      `/hr/employees/new/${region}?error=${encodeURIComponent(
        salaryError instanceof Error ? salaryError.message : "Unable to create salary record.",
      )}`,
    );
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath(`/hr/employees/${data.id}`);
  revalidatePath("/manager/dashboard");
  revalidatePath("/accounts/dashboard");
  redirect(
    `/hr/employees/${data.id}?message=${encodeURIComponent("Employee saved successfully. Upload the signed document after the employee signs the offer letter.")}`,
  );
}

export async function createPakistanEmployeeAction(formData: FormData) {
  await saveEmployee("pakistan", formData, buildPakistanFormData(formData));
}

export async function createUaeEmployeeAction(formData: FormData) {
  await saveEmployee("uae", formData, buildUaeFormData(formData));
}

function mergeFormDataPreservingSalary(
  existing: HrEmployeeFormData | null | undefined,
  incoming: HrEmployeeFormData,
): HrEmployeeFormData {
  const existingSalary = existing?.salary_info;
  if (existingSalary?.basic_salary && Number(existingSalary.basic_salary) > 0) {
    return { ...incoming, salary_info: existingSalary };
  }
  return incoming;
}

function buildEmployeeRowFields(
  region: HrEmployeeRegion,
  payload: HrEmployeeFormData,
) {
  const personal = payload.personal_info;
  const employeeInfo = payload.employee_info;
  const cnic =
    region === "pakistan" ? payload.region_details.cnic_number || null : null;

  return {
    employee_region: region,
    company_employee_id: employeeInfo.employee_id || null,
    full_name: personal.full_name,
    email: personal.personal_email || null,
    phone: personal.mobile_number,
    department: employeeInfo.department || null,
    position: employeeInfo.designation || null,
    designation: employeeInfo.designation || null,
    join_date: parseOptionalDate(employeeInfo.joining_date),
    cnic,
    form_data: payload,
    updated_at: new Date().toISOString(),
  };
}

export async function saveEmployeeDetailsStepAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("hr");
  const region = parseString(formData, "employee_region") as HrEmployeeRegion;
  const employeeId = parseHrEmployeeRecordId(formData);

  if (region !== "pakistan" && region !== "uae") {
    redirect("/hr/employees/new?error=Invalid%20employee%20region.");
  }

  const payload =
    region === "pakistan"
      ? buildPakistanFormData(formData)
      : buildUaeFormData(formData);

  const fullName = payload.personal_info.full_name;
  const mobile = payload.personal_info.mobile_number;

  if (!fullName || !mobile) {
    const error = encodeURIComponent("Full name and mobile number are required.");
    redirect(
      employeeId
        ? onboardingRedirectPath(region, employeeId, "details", "error", "Full name and mobile number are required.")
        : `/hr/employees/new/${region}?error=${error}`,
    );
  }

  if (payload.employee_declaration.declaration_accepted !== "yes") {
    redirect(
      employeeId
        ? onboardingRedirectPath(region, employeeId, "details", "error", "Employee declaration must be accepted.")
        : `/hr/employees/new/${region}?error=Employee%20declaration%20must%20be%20accepted.`,
    );
  }

  const adminClient = createAdminClient();
  let savedEmployeeId = employeeId;

  if (employeeId) {
    const { data: existing } = await adminClient
      .from("hr_employees")
      .select("id, form_data")
      .eq("id", employeeId)
      .maybeSingle();

    if (!existing) {
      redirect(`/hr/employees/new/${region}?error=Employee%20not%20found.`);
    }

    const mergedPayload = mergeFormDataPreservingSalary(
      existing.form_data as HrEmployeeFormData,
      payload,
    );

    const { error } = await adminClient
      .from("hr_employees")
      .update(buildEmployeeRowFields(region, mergedPayload))
      .eq("id", employeeId);

    if (error) {
      redirect(
        onboardingRedirectPath(region, employeeId, "details", "error", error.message),
      );
    }
  } else {
    const { data, error } = await adminClient
      .from("hr_employees")
      .insert({
        ...buildEmployeeRowFields(region, payload),
        document_status: "awaiting_signed_copy",
        created_by: profile.id,
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      redirect(
        `/hr/employees/new/${region}?error=${encodeURIComponent(error?.message ?? "Unable to save employee details.")}`,
      );
    }

    savedEmployeeId = data.id;
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath(`/hr/employees/${savedEmployeeId}`);
  redirect(
    onboardingRedirectPath(
      region,
      savedEmployeeId,
      "salary",
      "message",
      "Employee details saved. Continue with salary.",
    ),
  );
}

export async function saveEmployeeSalaryStepAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("hr");
  const region = parseString(formData, "employee_region") as HrEmployeeRegion;
  const employeeId = parseHrEmployeeRecordId(formData);

  if (region !== "pakistan" && region !== "uae") {
    redirect("/hr/employees/new?error=Invalid%20employee%20region.");
  }

  if (!employeeId) {
    redirect(`/hr/employees/new/${region}?error=Save%20employee%20details%20first.`);
  }

  const salaryInfo = parseSalaryInfo(formData);
  const monthlySalary = computeMonthlySalaryTotal(salaryInfo);

  if (!monthlySalary || monthlySalary <= 0) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "salary",
        "error",
        "Monthly salary is required. Enter a basic salary amount.",
      ),
    );
  }

  if (!salaryInfo.salary_due_date) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "salary",
        "error",
        "First salary due date is required.",
      ),
    );
  }

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("id, full_name, form_data")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) {
    redirect(`/hr/employees/new/${region}?error=Employee%20not%20found.`);
  }

  const existingFormData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const updatedFormData: HrEmployeeFormData = {
    ...existingFormData,
    salary_info: salaryInfo,
  };

  const { error: updateError } = await adminClient
    .from("hr_employees")
    .update({
      form_data: updatedFormData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", employeeId);

  if (updateError) {
    redirect(
      onboardingRedirectPath(region, employeeId, "salary", "error", updateError.message),
    );
  }

  await adminClient.from("salary_records").delete().eq("hr_employee_id", employeeId);

  try {
    await saveEmployeeSalaryRecord(
      employeeId,
      employee.full_name,
      region,
      salaryInfo,
      profile.id,
    );
  } catch (salaryError) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "salary",
        "error",
        salaryError instanceof Error ? salaryError.message : "Unable to save salary record.",
      ),
    );
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath(`/hr/employees/${employeeId}`);
  revalidatePath("/manager/dashboard");
  revalidatePath("/accounts/dashboard");
  redirect(
    onboardingRedirectPath(
      region,
      employeeId,
      "documents",
      "message",
      "Salary saved. Upload documents to complete onboarding.",
    ),
  );
}

export async function completeEmployeeOnboardingAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("hr");
  const region = parseString(formData, "employee_region") as HrEmployeeRegion;
  const employeeId = parseHrEmployeeRecordId(formData);
  const offerLetter = formData.get("offer_letter");

  if (region !== "pakistan" && region !== "uae") {
    redirect("/hr/employees/new?error=Invalid%20employee%20region.");
  }

  if (!employeeId) {
    redirect(`/hr/employees/new/${region}?error=Save%20employee%20details%20first.`);
  }

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("id, full_name, form_data, offer_letter_path")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) {
    redirect(`/hr/employees/new/${region}?error=Employee%20not%20found.`);
  }

  const existingFormData = (employee.form_data ?? {}) as HrEmployeeFormData;
  if (!hasEmployeeSalaryInFormData(existingFormData)) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "salary",
        "error",
        "Salary must be saved before completing onboarding.",
      ),
    );
  }

  const documentList = region === "pakistan" ? PAKISTAN_DOCUMENTS : UAE_DOCUMENTS;
  const documentsChecklist = parseDocumentChecklist(formData, documentList);
  const updatedFormData: HrEmployeeFormData = {
    ...existingFormData,
    documents_checklist: documentsChecklist,
  };

  let uploadedOfferLetter: { path: string; name: string } | null = null;

  if (offerLetter instanceof File && offerLetter.size > 0) {
    try {
      uploadedOfferLetter = await uploadHrEmployeeDocument(
        offerLetter,
        profile.id,
        "offer-letters",
      );
    } catch (uploadError) {
      redirect(
        onboardingRedirectPath(
          region,
          employeeId,
          "documents",
          "error",
          uploadError instanceof Error ? uploadError.message : "Unable to upload offer letter.",
        ),
      );
    }
  } else if (!employee.offer_letter_path) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "documents",
        "error",
        "Offer letter upload is required.",
      ),
    );
  }

  if (uploadedOfferLetter) {
    if (employee.offer_letter_path) {
      await deleteHrEmployeeDocument(employee.offer_letter_path);
    }

    const { error: offerLetterError } = await adminClient
      .from("hr_employees")
      .update({
        offer_letter_path: uploadedOfferLetter.path,
        offer_letter_name: uploadedOfferLetter.name,
        form_data: updatedFormData,
        document_status: "awaiting_signed_copy",
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId);

    if (offerLetterError) {
      await deleteHrEmployeeDocument(uploadedOfferLetter.path);
      redirect(
        onboardingRedirectPath(region, employeeId, "documents", "error", offerLetterError.message),
      );
    }
  } else {
    const { error: formDataError } = await adminClient
      .from("hr_employees")
      .update({
        form_data: updatedFormData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId);

    if (formDataError) {
      redirect(
        onboardingRedirectPath(region, employeeId, "documents", "error", formDataError.message),
      );
    }
  }

  try {
    await saveEmployeeOnboardingDocuments(employeeId, formData, documentList, profile.id);
  } catch (documentError) {
    redirect(
      onboardingRedirectPath(
        region,
        employeeId,
        "documents",
        "error",
        documentError instanceof Error
          ? documentError.message
          : "Unable to upload employee documents.",
      ),
    );
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath(`/hr/employees/${employeeId}`);
  revalidatePath("/manager/dashboard");
  redirect(
    `/hr/employees/${employeeId}?message=${encodeURIComponent("Employee onboarding completed. Upload the signed document after the employee signs the offer letter.")}`,
  );
}

function hasEmployeeSalaryInFormData(formData: HrEmployeeFormData) {
  const salaryInfo = formData.salary_info;
  if (!salaryInfo?.basic_salary) return false;
  return Number(salaryInfo.basic_salary) > 0;
}

function parsePayPeriodMonth(value: string) {
  if (!/^\d{4}-\d{2}$/.test(value)) {
    return null;
  }
  return `${value}-01`;
}

function parseNonNegativeAmount(formData: FormData, name: string) {
  const parsed = Number(parseString(formData, name));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

export async function generateSalarySlipAction(formData: FormData) {
  const { profile } = await requireActiveStaffRole("hr");
  const employeeId = parseString(formData, "employee_id");
  const payPeriodMonth = parsePayPeriodMonth(parseString(formData, "pay_period_month"));

  if (!employeeId) {
    redirect("/hr/salary-slips?error=Select%20an%20employee.");
  }

  if (!payPeriodMonth) {
    redirect("/hr/salary-slips?error=Select%20a%20valid%20pay%20period%20month.");
  }

  const incomeTax = parseNonNegativeAmount(formData, "income_tax_deduction");
  const otherDeduction = parseNonNegativeAmount(formData, "other_deduction");
  const otherDeductionLabel = parseString(formData, "other_deduction_label") || null;
  const bonusMode: SalarySlipBonusMode =
    parseString(formData, "other_bonus_mode") === "percent" ? "percent" : "amount";
  const bonusAmountInput = parseNonNegativeAmount(formData, "other_bonus");
  const bonusPercentInput = parseNonNegativeAmount(formData, "other_bonus_percent");
  const otherBonusLabel = parseString(formData, "other_bonus_label") || null;
  const notes = parseString(formData, "notes") || null;

  const adminClient = createAdminClient();
  const { hrSalarySlipHasBonusColumns, hrSalarySlipHasBonusModeColumns } = await import(
    "@/lib/hr/salary-slip-schema"
  );
  const hasBonusColumns = await hrSalarySlipHasBonusColumns(adminClient);
  const hasBonusModeColumns = await hrSalarySlipHasBonusModeColumns(adminClient);

  if (!hasBonusColumns && (bonusAmountInput > 0 || bonusPercentInput > 0 || otherBonusLabel)) {
    redirect(
      "/hr/salary-slips?error=Bonus%20requires%20a%20database%20update.%20Run%20the%20salary%20slip%20bonus%20SQL%20migrations%20in%20Supabase.",
    );
  }
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("*")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) {
    redirect("/hr/salary-slips?error=Employee%20not%20found.");
  }

  const employeeFormData = (employee.form_data ?? {}) as HrEmployeeFormData;
  if (!hasEmployeeSalaryInFormData(employeeFormData)) {
    redirect(
      "/hr/salary-slips?error=Employee%20salary%20details%20are%20missing.%20Complete%20onboarding%20salary%20first.",
    );
  }

  const basicSalary = parseSalaryAmount(employeeFormData.salary_info?.basic_salary ?? "0");
  const otherBonus = resolveBonusAmount(basicSalary, bonusMode, bonusAmountInput, bonusPercentInput);
  const otherBonusPercent = bonusMode === "percent" ? bonusPercentInput : 0;

  const payload = {
    hr_employee_id: employeeId,
    pay_period_month: payPeriodMonth,
    income_tax_deduction: incomeTax,
    other_deduction: otherDeduction,
    other_deduction_label: otherDeductionLabel,
    ...(hasBonusColumns
      ? {
          other_bonus: otherBonus,
          other_bonus_label: otherBonusLabel,
          ...(hasBonusModeColumns
            ? { other_bonus_mode: bonusMode, other_bonus_percent: otherBonusPercent }
            : {}),
        }
      : {}),
    notes,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await adminClient
    .from("hr_salary_slips")
    .select("id")
    .eq("hr_employee_id", employeeId)
    .eq("pay_period_month", payPeriodMonth)
    .maybeSingle();

  let slipId = existing?.id;

  if (existing?.id) {
    const { error } = await adminClient
      .from("hr_salary_slips")
      .update(payload)
      .eq("id", existing.id);

    if (error) {
      redirect(`/hr/salary-slips?error=${encodeURIComponent(error.message)}`);
    }
  } else {
    const { data, error } = await adminClient
      .from("hr_salary_slips")
      .insert({
        ...payload,
        created_by: profile.id,
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      redirect(
        `/hr/salary-slips?error=${encodeURIComponent(error?.message ?? "Unable to save salary slip.")}`,
      );
    }

    slipId = data.id;
  }

  if (!slipId) {
    redirect("/hr/salary-slips?error=Unable%20to%20save%20salary%20slip.");
  }

  revalidatePath("/hr/salary-slips");
  revalidatePath("/hr/dashboard");
  redirect(
    `/hr/salary-slips?message=${encodeURIComponent("Salary slip generated.")}&downloadSlipId=${slipId}`,
  );
}

export async function uploadSignedEmployeeDocumentAction(formData: FormData) {
  await requireActiveStaffRole("hr");

  const employeeId = parseString(formData, "employee_id");
  const signedDocument = formData.get("signed_document");

  if (!employeeId) {
    redirect("/hr/employees?error=Employee%20ID%20is%20required.");
  }

  if (!(signedDocument instanceof File) || signedDocument.size === 0) {
    redirect(
      `/hr/employees/${employeeId}?error=${encodeURIComponent("Signed document upload is required.")}`,
    );
  }

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("id,signed_document_path,created_by")
    .eq("id", employeeId)
    .maybeSingle();

  if (!employee) {
    redirect("/hr/employees?error=Employee%20not%20found.");
  }

  let uploadedSignedDocument: { path: string; name: string };
  try {
    uploadedSignedDocument = await uploadHrEmployeeDocument(
      signedDocument,
      employee.created_by,
      "signed-documents",
    );
  } catch (uploadError) {
    redirect(
      `/hr/employees/${employeeId}?error=${encodeURIComponent(
        uploadError instanceof Error ? uploadError.message : "Unable to upload signed document.",
      )}`,
    );
  }

  if (employee.signed_document_path) {
    await deleteHrEmployeeDocument(employee.signed_document_path);
  }

  const { error } = await adminClient
    .from("hr_employees")
    .update({
      signed_document_path: uploadedSignedDocument.path,
      signed_document_name: uploadedSignedDocument.name,
      document_status: "signed_complete",
      updated_at: new Date().toISOString(),
    })
    .eq("id", employeeId);

  if (error) {
    await deleteHrEmployeeDocument(uploadedSignedDocument.path);
    redirect(`/hr/employees/${employeeId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath(`/hr/employees/${employeeId}`);
  redirect(
    `/hr/employees/${employeeId}?message=${encodeURIComponent("Signed document uploaded successfully.")}`,
  );
}

export async function deleteEmployeeAction(formData: FormData) {
  await requireActiveStaffRole("hr");
  const employeeId = String(formData.get("employeeId") ?? "");
  if (!employeeId) {
    redirect("/hr/employees?error=Employee%20ID%20is%20required.");
  }

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("offer_letter_path,signed_document_path")
    .eq("id", employeeId)
    .maybeSingle();

  const { data: onboardingDocuments } = await adminClient
    .from("hr_employee_documents")
    .select("file_path")
    .eq("employee_id", employeeId);

  const { error } = await adminClient.from("hr_employees").delete().eq("id", employeeId);

  if (error) {
    redirect(`/hr/employees?error=${encodeURIComponent(error.message)}`);
  }

  if (employee) {
    await deleteHrEmployeeDocument(employee.offer_letter_path);
    await deleteHrEmployeeDocument(employee.signed_document_path);
  }

  for (const document of onboardingDocuments ?? []) {
    await deleteHrEmployeeDocument(document.file_path);
  }

  revalidatePath("/hr/dashboard");
  revalidatePath("/hr/employees");
  revalidatePath("/manager/dashboard");
  redirect("/hr/employees?message=Employee%20deleted.");
}
