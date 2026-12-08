import { todayIsoDate } from "@/lib/dates";
import { constructionLedgerHasApprovalColumns } from "@/lib/accounts/construction-projects";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getSalaryLedgerProjectId() {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("accounts_salary_ledger_settings")
    .select("project_id")
    .eq("id", true)
    .maybeSingle<{ project_id: string | null }>();

  if (error?.message?.includes("accounts_salary_ledger_settings")) {
    return null;
  }

  return data?.project_id ?? null;
}

export async function setSalaryLedgerProjectId(projectId: string | null, updatedBy: string) {
  const adminClient = createAdminClient();
  const { error } = await adminClient.from("accounts_salary_ledger_settings").upsert({
    id: true,
    project_id: projectId,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return error.message;
  }
  return null;
}

export async function syncUnlinkedSalariesToLedger(projectId: string) {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("salary_records")
    .select("id,employee_name,amount,period_label,due_date,created_by,ledger_entry_id");

  if (error) {
    if (error.message.includes("ledger_entry_id") || error.message.includes("accounts_salary_ledger_settings")) {
      return { posted: 0, error: "Run the salary ledger SQL migration before linking salaries." };
    }
    return { posted: 0, error: error.message };
  }

  const unlinked = (data ?? []).filter((row) => !row.ledger_entry_id);
  let posted = 0;
  for (const row of unlinked) {
    const result = await postSalaryRecordToLinkedLedger({
      employeeName: row.employee_name,
      amount: Number(row.amount),
      periodLabel: row.period_label,
      dueDate: row.due_date,
      createdBy: row.created_by,
      salaryRecordId: row.id,
      projectId,
    });
    if (result.entryId) posted += 1;
  }

  return { posted, error: null };
}

export async function postSalaryRecordToLinkedLedger(input: {
  employeeName: string;
  amount: number;
  periodLabel?: string | null;
  dueDate?: string | null;
  createdBy: string;
  salaryRecordId?: string;
  projectId?: string | null;
}) {
  const projectId = input.projectId ?? (await getSalaryLedgerProjectId());
  if (!projectId) {
    return { projectId: null, entryId: null };
  }

  const adminClient = createAdminClient();
  const { data: project } = await adminClient
    .from("construction_projects")
    .select("id,project_name,site_location")
    .eq("id", projectId)
    .maybeSingle<{ id: string; project_name: string; site_location: string | null }>();

  if (!project) {
    return { projectId: null, entryId: null };
  }

  const hasApprovalColumns = await constructionLedgerHasApprovalColumns(adminClient);
  const period = input.periodLabel ? ` (${input.periodLabel})` : "";
  const { data, error } = await adminClient
    .from("construction_ledger")
    .insert({
      project_id: project.id,
      project_name: project.project_name,
      site_location: project.site_location,
      ledger_date: input.dueDate || todayIsoDate(),
      ledger_type: "expense",
      category: "miscellaneous",
      sub_category: "salary",
      amount: input.amount,
      payment_mode: "bank",
      paid_status: "unpaid",
      vendor_name: input.employeeName,
      description: `Salary — ${input.employeeName}${period}`,
      ...(hasApprovalColumns ? { status: "pending" as const } : {}),
      created_by: input.createdBy,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !data?.id) {
    console.error("Unable to post salary to ledger:", error?.message);
    return { projectId: project.id, entryId: null };
  }

  if (input.salaryRecordId) {
    await adminClient
      .from("salary_records")
      .update({
        ledger_project_id: project.id,
        ledger_entry_id: data.id,
      })
      .eq("id", input.salaryRecordId);
  }

  return { projectId: project.id, entryId: data.id };
}
