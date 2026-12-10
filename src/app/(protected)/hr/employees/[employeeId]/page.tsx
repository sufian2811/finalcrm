import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import { HrDocumentStatusBadge } from "@/components/hr/hr-document-status-badge";
import { UploadSignedDocumentForm } from "@/components/hr/upload-signed-document-form";
import { deleteEmployeeAction } from "@/app/(protected)/hr/actions";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { getHrEmployeeDocumentSignedUrl, buildHrEmployeeDocumentUrlMap } from "@/lib/hr/employee-documents";
import { isHrSignedDocumentComplete } from "@/lib/hr/employee-document-status";
import {
  fetchHrEmployeeDocuments,
  groupHrEmployeeDocuments,
} from "@/lib/hr/employee-onboarding-documents";
import { regionLabel } from "@/lib/hr/employee-form";
import { formatSalaryForRegion, salaryStatusLabel } from "@/lib/hr/hr-salaries";
import {
  computeSlipAmounts,
  formatSalarySlipPeriod,
} from "@/lib/hr/salary-slip-calculations";
import type { HrEmployee, HrEmployeeFormData, HrSalarySlip, SalaryRecord } from "@/lib/auth/types";
import { formatDisplayDate } from "@/lib/dates";

type EmployeeDetailPageProps = {
  params: Promise<{ employeeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function DetailGrid({ data }: { data: Record<string, string> }) {
  const entries = Object.entries(data).filter(([, value]) => value);
  if (entries.length === 0) {
    return <p className="text-sm text-gray-500">No data provided.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {entries.map(([key, value]) => (
        <div key={key} className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
          <p className="text-xs uppercase tracking-widest text-gray-500">
            {key.replace(/_/g, " ")}
          </p>
          <p className="mt-1 text-sm text-[#1A1A1A] break-words">{value}</p>
        </div>
      ))}
    </div>
  );
}

export default async function EmployeeDetailPage({ params, searchParams }: EmployeeDetailPageProps) {
  await requireActiveStaffRole("hr");
  const { employeeId } = await params;
  const query = await searchParams;
  const message =
    typeof query.message === "string" ? decodeURIComponent(query.message) : undefined;
  const error =
    typeof query.error === "string" ? decodeURIComponent(query.error) : undefined;

  const adminClient = createAdminClient();
  const { data: employee } = await adminClient
    .from("hr_employees")
    .select("*")
    .eq("id", employeeId)
    .maybeSingle<HrEmployee>();

  if (!employee) {
    notFound();
  }

  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const onboardingDocuments = await fetchHrEmployeeDocuments(employeeId);
  const onboardingDocumentUrls = await buildHrEmployeeDocumentUrlMap(
    onboardingDocuments.map((document) => document.file_path),
  );
  const groupedOnboardingDocuments = groupHrEmployeeDocuments(onboardingDocuments);
  const { data: salaryRecordsRaw } = await adminClient
    .from("salary_records")
    .select("id,employee_name,amount,salary_status,period_label,due_date,notes,created_at")
    .eq("hr_employee_id", employeeId)
    .order("created_at", { ascending: false })
    .returns<Pick<SalaryRecord, "id" | "employee_name" | "amount" | "salary_status" | "period_label" | "due_date" | "notes" | "created_at">[]>();
  const { data: monthlySlipsRaw } = await adminClient
    .from("hr_salary_slips")
    .select("*")
    .eq("hr_employee_id", employeeId)
    .order("pay_period_month", { ascending: false })
    .returns<HrSalarySlip[]>();
  const salaryRecords = salaryRecordsRaw ?? [];
  const monthlySlips = monthlySlipsRaw ?? [];
  const offerLetterUrl = await getHrEmployeeDocumentSignedUrl(employee.offer_letter_path);
  const signedDocumentUrl = await getHrEmployeeDocumentSignedUrl(employee.signed_document_path);
  const signedComplete = isHrSignedDocumentComplete(employee);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/hr/employees" className="text-sm text-[#2A6478] hover:underline">
            ← Back to employees
          </Link>
          <h1 className="mt-2 text-3xl tracking-tight text-[#1A1A1A]">{employee.full_name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {employee.employee_region ? regionLabel(employee.employee_region) : "Employee"} • Added{" "}
            {new Date(employee.created_at).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/hr/salary-slips?employeeId=${employee.id}`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
          >
            Generate Salary Slip
          </Link>
          <a
            href={`/api/hr/employees/${employee.id}/pdf`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
          >
            Download PDF
          </a>
          <form action={deleteEmployeeAction}>
            <input type="hidden" name="employeeId" value={employee.id} />
            <AdminFormSubmitButton
              idleText="Delete employee"
              pendingText="Deleting..."
              variant="outline"
              className="h-10 rounded-lg border-[#2A6478] text-[#2A6478] hover:bg-[#FDF2F0] text-sm"
            />
          </form>
        </div>
      </div>

      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <HrDocumentStatusBadge employee={employee} showHint />

      {!signedComplete && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900">Action required</CardTitle>
            <CardDescription className="text-amber-800">
              The offer letter has been uploaded. After the employee signs it, upload the signed
              document below to complete this employee record.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UploadSignedDocumentForm
              employeeId={employee.id}
              offerLetterUrl={offerLetterUrl}
              offerLetterName={employee.offer_letter_name}
            />
          </CardContent>
        </Card>
      )}

      {signedComplete && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-green-900">Signed document complete</CardTitle>
            <CardDescription className="text-green-800">
              The signed onboarding document has been uploaded for this employee.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {signedDocumentUrl ? (
              <Link
                href={signedDocumentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2A6478] hover:underline"
              >
                {employee.signed_document_name || "View signed document"}
              </Link>
            ) : (
              <p>{employee.signed_document_name || "Signed document on file"}</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Documents</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 text-sm">
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Offer Letter</p>
            {offerLetterUrl ? (
              <Link
                href={offerLetterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-[#2A6478] hover:underline"
              >
                {employee.offer_letter_name || "View offer letter"}
              </Link>
            ) : (
              <p className="mt-1">—</p>
            )}
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Signed Document</p>
            {signedDocumentUrl ? (
              <Link
                href={signedDocumentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-[#2A6478] hover:underline"
              >
                {employee.signed_document_name || "View signed document"}
              </Link>
            ) : (
              <p className="mt-1 text-amber-700">Not uploaded yet</p>
            )}
          </div>
        </CardContent>
      </Card>

      {onboardingDocuments.length > 0 && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader>
            <CardTitle>Uploaded Onboarding Documents</CardTitle>
            <CardDescription>
              {onboardingDocuments.length} file(s) uploaded during employee creation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[...groupedOnboardingDocuments.entries()].map(([label, files]) => (
              <div key={label} className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
                <p className="text-xs uppercase tracking-widest text-gray-500">{label}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {files.map((file) => {
                    const url = onboardingDocumentUrls[file.file_path];
                    return (
                      <li key={file.id}>
                        {url ? (
                          <Link
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#2A6478] hover:underline"
                          >
                            {file.file_name}
                          </Link>
                        ) : (
                          file.file_name
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Employee ID</p>
            <p className="mt-1 font-medium">{employee.company_employee_id || "—"}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Department</p>
            <p className="mt-1 font-medium">{employee.department || "—"}</p>
          </div>
          <div className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Designation</p>
            <p className="mt-1 font-medium">{employee.designation ?? employee.position ?? "—"}</p>
          </div>
        </CardContent>
      </Card>

      {formData.employee_info && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>1. Employee Information</CardTitle></CardHeader>
          <CardContent><DetailGrid data={formData.employee_info} /></CardContent>
        </Card>
      )}

      {formData.personal_info && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>2. Personal Information</CardTitle></CardHeader>
          <CardContent><DetailGrid data={formData.personal_info} /></CardContent>
        </Card>
      )}

      {formData.region_details && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader>
            <CardTitle>
              {employee.employee_region === "uae"
                ? "UAE (Dubai) Employee Details"
                : "Pakistan Employee Details"}
            </CardTitle>
          </CardHeader>
          <CardContent><DetailGrid data={formData.region_details} /></CardContent>
        </Card>
      )}

      {formData.salary_info && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Salary Information</CardTitle>
              <CardDescription>
                Base salary setup and monthly generated salary slips for this employee.
              </CardDescription>
            </div>
            {monthlySlips.length > 0 && (
              <a
                href={`/api/hr/employees/${employee.id}/salary-statement/pdf`}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
              >
                Download All Salary Records
              </a>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <DetailGrid data={formData.salary_info} />
            {monthlySlips.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-widest text-gray-500">
                  Monthly Salary Records
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-[#E0DDD9] text-left text-xs uppercase tracking-widest text-gray-500">
                        <th className="py-2 pr-4">Pay Period</th>
                        <th className="py-2 px-3">Gross</th>
                        <th className="py-2 px-3">Deductions</th>
                        <th className="py-2 px-3">Net Pay</th>
                        <th className="py-2 pl-3 text-right">Slip</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlySlips.map((slip) => {
                        const amounts = computeSlipAmounts(employee, slip);
                        return (
                          <tr key={slip.id} className="border-b border-[#EAE7E2]">
                            <td className="py-3 pr-4">
                              {formatSalarySlipPeriod(slip.pay_period_month)}
                            </td>
                            <td className="py-3 px-3">
                              {formatSalaryForRegion(
                                employee.employee_region,
                                amounts.grossSalary,
                              )}
                            </td>
                            <td className="py-3 px-3">
                              {formatSalaryForRegion(
                                employee.employee_region,
                                amounts.totalDeductions,
                              )}
                            </td>
                            <td className="py-3 px-3 font-medium">
                              {formatSalaryForRegion(employee.employee_region, amounts.netPay)}
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <a
                                href={`/api/hr/salary-slips/${slip.id}/pdf`}
                                className="text-[#2A6478] hover:underline"
                              >
                                Download
                              </a>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {monthlySlips.length === 0 && (
              <p className="text-sm text-gray-500">
                No monthly salary slips yet. Generate slips from the Salary Slips page.
              </p>
            )}
            {salaryRecords.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-widest text-gray-500">Payroll Records</p>
                {salaryRecords.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] p-3 text-sm"
                  >
                    <p className="font-medium text-[#1A1A1A]">
                      {formatSalaryForRegion(employee.employee_region, Number(record.amount))}
                    </p>
                    <p className="mt-1 text-gray-600 capitalize">
                      {salaryStatusLabel(record.salary_status)}
                      {record.period_label ? ` • ${record.period_label}` : ""}
                      {record.due_date
                        ? ` • Due ${formatDisplayDate(record.due_date)}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!!formData.education?.length && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>Education Details</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {formData.education.map((row, index) => (
              <DetailGrid key={index} data={row} />
            ))}
          </CardContent>
        </Card>
      )}

      {!!formData.employment_history?.length && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>Employment History</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {formData.employment_history.map((row, index) => (
              <DetailGrid key={index} data={row} />
            ))}
          </CardContent>
        </Card>
      )}

      {!!formData.references?.length && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>References</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {formData.references.map((row, index) => (
              <DetailGrid key={index} data={row} />
            ))}
          </CardContent>
        </Card>
      )}

      {formData.documents_checklist && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>Documents Checklist</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-[#E0DDD9] text-left text-xs uppercase tracking-widest text-gray-500">
                    <th className="py-2 pr-4">Document</th>
                    <th className="py-2 px-3">Submitted</th>
                    <th className="py-2 px-3">Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(formData.documents_checklist).map(([key, item]) => (
                    <tr key={key} className="border-b border-[#EAE7E2]">
                      <td className="py-3 pr-4 capitalize">{key.replace(/_/g, " ")}</td>
                      <td className="py-3 px-3">{item.submitted ? "Yes" : "No"}</td>
                      <td className="py-3 px-3">{item.verified ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {formData.hr_verification && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>HR Verification</CardTitle></CardHeader>
          <CardContent><DetailGrid data={formData.hr_verification} /></CardContent>
        </Card>
      )}

      {formData.employee_declaration && (
        <Card className="border-[#E0DDD9] bg-white">
          <CardHeader><CardTitle>Employee Declaration</CardTitle></CardHeader>
          <CardContent><DetailGrid data={formData.employee_declaration} /></CardContent>
        </Card>
      )}
    </div>
  );
}
