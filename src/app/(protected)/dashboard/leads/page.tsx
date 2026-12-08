import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireActiveAgent, requireAgent } from "@/lib/auth/guards";
import type { Lead, LeadStatus } from "@/lib/auth/types";
import { AgentRealtimeRefresh } from "@/components/agent/agent-realtime-refresh";
import { PendingLink } from "@/components/shared/pending-link";
import {
  applyAgentLeadFilters,
  applyAgentLeadQueueOrder,
  buildAgentLeadQueryString,
  parseAgentLeadFilters,
} from "@/lib/leads/agent-lead-queue";
import { LEAD_STATUSES, formatLeadStatus, getLeadStatusClasses } from "@/lib/leads/lead-statuses";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type AgentLeadsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const leadStatuses = LEAD_STATUSES;

const AGENT_LEADS_PAGE_SIZE = 50;

function buildLeadsPageHref(returnQuery: string, targetPage: number) {
  const search = new URLSearchParams(returnQuery);
  if (targetPage > 1) search.set("page", String(targetPage));
  else search.delete("page");
  const query = search.toString();
  return `/dashboard/leads${query ? `?${query}` : ""}`;
}

/** Only what the leads table renders. */
type AgentLeadRow = Pick<Lead, "id" | "full_name" | "email" | "phone" | "source" | "budget" | "area" | "status">;

export default async function AgentLeadsPage({ searchParams }: AgentLeadsPageProps) {
  const { profile } = await requireAgent();
  const adminClient = createAdminClient();
  const params = await searchParams;

  const filters = parseAgentLeadFilters(params);
  const {
    status: filterStatus,
    source: filterSource,
    area: filterArea,
    budgetMin,
    budgetMax,
    q,
  } = filters;
  const selectedLeadId = typeof params.lead_id === "string" ? params.lead_id : "";
  const message = typeof params.message === "string" ? decodeURIComponent(params.message) : undefined;
  const error = typeof params.error === "string" ? decodeURIComponent(params.error) : undefined;
  const page = Math.max(1, Number(typeof params.page === "string" ? params.page : "1") || 1);
  const rangeFrom = (page - 1) * AGENT_LEADS_PAGE_SIZE;

  // Only the columns the table renders: pulling every column, notes and
  // custom_fields included, made this response roughly twice the size.
  // Paging keeps it to one screenful instead of PostgREST's 1000-row ceiling.
  const leadsQuery = applyAgentLeadQueueOrder(
    applyAgentLeadFilters(
      adminClient
        .from("leads")
        .select("id,full_name,email,phone,source,budget,area,status", { count: "exact" })
        .eq("assigned_agent_id", profile.id),
      filters,
    ),
  ).range(rangeFrom, rangeFrom + AGENT_LEADS_PAGE_SIZE - 1);

  const [
    { data: leads, count: filteredLeadCount = 0 },
    { data: settings },
    { data: pendingTasks },
    { count: unreadNotificationsCount = 0 },
    statusCountsRes,
  ] = await Promise.all([
    leadsQuery.returns<AgentLeadRow[]>(),
    adminClient
      .from("crm_settings")
      .select("mandatory_transition_notes,close_lost_requires_activity,sla_follow_up_delay_hours")
      .eq("id", true)
      .maybeSingle<{
        mandatory_transition_notes: boolean;
        close_lost_requires_activity: boolean;
        sla_follow_up_delay_hours: number;
      }>(),
    adminClient
      .from("follow_up_tasks")
      .select("id,lead_id,due_at,status")
      .eq("assigned_agent_id", profile.id)
      .eq("status", "pending")
      .returns<Array<{ id: string; lead_id: string; due_at: string; status: string }>>(),
    adminClient
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("is_read", false),
    // Counted in Postgres across every assigned lead. Counting the fetched
    // rows in JS silently under-reported once an agent passed 1000 leads.
    adminClient.rpc("get_lead_status_counts", { p_assigned_agent_id: profile.id }),
  ]);
  const myLeads = leads ?? [];
  const totalFilteredLeads = filteredLeadCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFilteredLeads / AGENT_LEADS_PAGE_SIZE));
  const unreadCount = unreadNotificationsCount ?? 0;
  const qualitySettings = {
    mandatory_transition_notes: settings?.mandatory_transition_notes ?? true,
    close_lost_requires_activity: settings?.close_lost_requires_activity ?? true,
    sla_follow_up_delay_hours: settings?.sla_follow_up_delay_hours ?? 24,
  };
  const now = new Date();
  const slaThresholdMs = qualitySettings.sla_follow_up_delay_hours * 60 * 60 * 1000;
  const pendingByLead = new Map<string, Array<{ id: string; lead_id: string; due_at: string; status: string }>>();
  for (const task of pendingTasks ?? []) {
    const list = pendingByLead.get(task.lead_id) ?? [];
    list.push(task);
    pendingByLead.set(task.lead_id, list);
  }
  const leadSlaBreached = new Map<string, boolean>();
  for (const lead of myLeads) {
    const tasksForLead = pendingByLead.get(lead.id) ?? [];
    const breached = tasksForLead.some((task) => now.getTime() - new Date(task.due_at).getTime() > slaThresholdMs);
    leadSlaBreached.set(lead.id, breached);
  }

  let selectedLead: Lead | null = null;
  let selectedLeadStatusLogs: Array<{
    id: string;
    previous_status: LeadStatus;
    new_status: LeadStatus;
    change_note: string | null;
    changed_by: string;
    created_at: string;
  }> = [];
  if (selectedLeadId) {
    const [{ data: leadData }, { data: statusLogs }] = await Promise.all([
      adminClient
        .from("leads")
        .select("id,full_name,email,phone,source,budget,location,area,status,assigned_agent_id,notes,custom_fields,created_by,created_at,updated_at")
        .eq("id", selectedLeadId)
        .eq("assigned_agent_id", profile.id)
        .maybeSingle<Lead>(),
      adminClient
        .from("lead_status_change_logs")
        .select("id,previous_status,new_status,change_note,changed_by,created_at")
        .eq("lead_id", selectedLeadId)
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<
          Array<{
            id: string;
            previous_status: LeadStatus;
            new_status: LeadStatus;
            change_note: string | null;
            changed_by: string;
            created_at: string;
          }>
        >(),
    ]);
    selectedLead = leadData ?? null;
    selectedLeadStatusLogs = statusLogs ?? [];
  }

  const returnQuery = buildAgentLeadQueryString(filters);

  const statusCountMap = Object.fromEntries(leadStatuses.map((status) => [status, 0])) as Record<LeadStatus, number>;
  for (const row of (statusCountsRes.data ?? []) as Array<{ status: LeadStatus; total: number | string }>) {
    if (statusCountMap[row.status] !== undefined) {
      statusCountMap[row.status] = Number(row.total ?? 0);
    }
  }

  return (
    <main className="min-h-screen bg-[#F4F1ED] p-2 md:p-3">
      <AgentRealtimeRefresh agentId={profile.id} />
      <div className="mx-auto grid w-full max-w-[98vw] grid-cols-1 gap-3 lg:grid-cols-[300px_1fr]">
        <aside className="sticky top-2 md:top-3 h-[calc(100vh-1rem)] md:h-[calc(100vh-1.5rem)] overflow-y-auto rounded-2xl border border-[#E0DDD9] bg-white/70 p-5 md:p-6">
          <div className="border-b border-[#EAE7E2] pb-4">
            <p className="text-xs uppercase tracking-[0.25em] text-[#2A6478]">Searock Real Estate</p>
            <h2 className="mt-2 text-xl tracking-tight text-[#1A1A1A]">Agent Workspace</h2>
          </div>

          <nav className="mt-5 space-y-1.5">
            <Link
              href="/dashboard"
              className="block rounded-xl px-3.5 py-3 text-base text-[#1A1A1A] hover:bg-[#F4F1ED]"
            >
              Dashboard
            </Link>
            <Link
              href="/dashboard/leads"
              className="block rounded-xl bg-[#2A6478] px-3.5 py-3 text-base text-white"
            >
              My Leads
            </Link>
            <Link
              href="/dashboard/follow-ups"
              className="block rounded-xl px-3.5 py-3 text-base text-[#1A1A1A] hover:bg-[#F4F1ED]"
            >
              Follow-ups
            </Link>
            <Link
              href="/dashboard/notifications"
              className="flex items-center justify-between rounded-xl px-3.5 py-3 text-base text-[#1A1A1A] hover:bg-[#F4F1ED]"
            >
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[#2A6478]/10 px-2 py-0.5 text-xs font-semibold text-[#2A6478]">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/dashboard/settings"
              className="block rounded-xl px-3.5 py-3 text-base text-[#1A1A1A] hover:bg-[#F4F1ED]"
            >
              Settings
            </Link>
          </nav>

          <div className="mt-6 rounded-xl border border-[#EAE7E2] bg-[#F9F8F6] p-3 text-xs text-gray-600">
            Signed in as:
            <p className="mt-1 truncate font-medium text-[#1A1A1A]">{profile.email}</p>
          </div>

          <form action={signOutAction} className="mt-5">
            <AdminFormSubmitButton
              idleText="Logout"
              pendingText="Logging out..."
              variant="outline"
              className="w-full rounded-xl border border-[#E0DDD9] px-3 py-3 text-base text-[#1A1A1A] hover:bg-[#F4F1ED]"
            />
          </form>
        </aside>

        <section className="min-w-0 rounded-2xl border border-[#E0DDD9] bg-white/70 p-5 md:p-7 space-y-4">
          <div>
            <h1 className="text-3xl tracking-tight text-[#1A1A1A]">My Assigned Leads</h1>
            <p className="text-sm text-gray-600">Manage your assigned leads and move them through the pipeline.</p>
            {message && <p className="mt-1 text-sm text-green-700">{message}</p>}
            {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            {leadStatuses.map((status) => (
              <div key={status} className="rounded-lg border border-[#EAE7E2] bg-white p-3">
                <p className="text-[11px] uppercase tracking-widest text-gray-500">{formatLeadStatus(status)}</p>
                <p className="mt-1 text-xl font-semibold text-[#1A1A1A]">{statusCountMap[status]}</p>
              </div>
            ))}
          </div>

          <Card className="border-[#E0DDD9] bg-white">
            <CardHeader>
              <CardTitle>Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <form action="/dashboard/leads" method="get" className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
                <Input name="q" defaultValue={q} placeholder="Search name/email/phone" className="h-10 rounded-lg" />
                <select name="status" defaultValue={filterStatus} className="h-10 rounded-lg border border-[#CEC8BF] px-3 text-sm bg-white">
                  <option value="all">all status</option>
                  {leadStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <Input name="source" defaultValue={filterSource} placeholder="Source" className="h-10 rounded-lg" />
                <Input name="area" defaultValue={filterArea} placeholder="Area" className="h-10 rounded-lg" />
                <Input name="budget_min" type="number" step="0.01" defaultValue={budgetMin} placeholder="Budget min" className="h-10 rounded-lg" />
                <Input name="budget_max" type="number" step="0.01" defaultValue={budgetMax} placeholder="Budget max" className="h-10 rounded-lg" />
                <AdminFormSubmitButton
                  idleText="Apply filters"
                  pendingText="Applying..."
                  className="h-10 rounded-lg bg-[#2A6478] text-white hover:bg-[#1E4F63]"
                />
              </form>
            </CardContent>
          </Card>

          <Card className="border-[#E0DDD9] bg-white">
            <CardHeader>
              <CardTitle>My Leads List</CardTitle>
            </CardHeader>
            <CardContent>
              {myLeads.length === 0 && <p className="text-sm text-gray-500">No assigned leads found.</p>}
              {myLeads.length > 0 && (
                <div className="max-w-full overflow-x-auto rounded-lg border border-[#EAE7E2]">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-[#FAF9F7]">
                        <TableHead>Name</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Area</TableHead>
                        <TableHead>Budget</TableHead>
                        <TableHead>SLA</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {myLeads.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell className="font-medium">{lead.full_name}</TableCell>
                          <TableCell className="text-xs text-gray-600">
                            {lead.email ?? "no-email"}
                            <br />
                            {lead.phone ?? "no-phone"}
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${getLeadStatusClasses(lead.status)}`}>
                              {formatLeadStatus(lead.status)}
                            </span>
                          </TableCell>
                          <TableCell>{lead.source}</TableCell>
                          <TableCell>{lead.area ?? "-"}</TableCell>
                          <TableCell>{lead.budget ?? "-"}</TableCell>
                          <TableCell>
                            {leadSlaBreached.get(lead.id) ? (
                              <span className="inline-flex rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                                SLA Breached
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-semibold text-[#166534]">
                                On Track
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex gap-1 items-center">
                              <PendingLink
                                href={`/dashboard/leads/${lead.id}?return=${encodeURIComponent(returnQuery)}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E0DDD9] px-3 text-xs font-medium text-[#1A1A1A] hover:bg-[#F4F1ED]"
                              >
                                Manage
                              </PendingLink>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              {totalFilteredLeads > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                  <p>
                    Showing {(rangeFrom + 1).toLocaleString()}-
                    {Math.min(rangeFrom + AGENT_LEADS_PAGE_SIZE, totalFilteredLeads).toLocaleString()} of{" "}
                    {totalFilteredLeads.toLocaleString()} leads
                  </p>
                  <div className="flex items-center gap-2">
                    <span>
                      Page {page.toLocaleString()} of {totalPages.toLocaleString()}
                    </span>
                    <PendingLink
                      href={buildLeadsPageHref(returnQuery, page - 1)}
                      aria-disabled={page <= 1}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E0DDD9] px-3 font-medium ${
                        page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-[#F4F1ED]"
                      }`}
                    >
                      Previous
                    </PendingLink>
                    <PendingLink
                      href={buildLeadsPageHref(returnQuery, page + 1)}
                      aria-disabled={page >= totalPages}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E0DDD9] px-3 font-medium ${
                        page >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-[#F4F1ED]"
                      }`}
                    >
                      Next
                    </PendingLink>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-[#E0DDD9] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE7E2] px-5 py-4">
              <div>
                <h3 className="text-xl font-semibold tracking-tight text-[#1A1A1A]">Lead Details</h3>
                <p className="text-sm text-gray-500">{selectedLead.full_name}</p>
              </div>
              <Link
                href={`/dashboard/leads${returnQuery ? `?${returnQuery}` : ""}`}
                className="rounded-md border border-[#E0DDD9] px-3 py-1.5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
              >
                Close
              </Link>
            </div>

            <div className="max-h-[75vh] overflow-y-auto p-5">
              <dl className="grid grid-cols-1 gap-y-3 text-sm md:grid-cols-2 md:gap-x-8">
                <SimpleDetailItem label="Full Name" value={selectedLead.full_name} />
                <SimpleDetailItem label="Email" value={selectedLead.email ?? "-"} />
                <SimpleDetailItem label="Phone" value={selectedLead.phone ?? "-"} />
                <SimpleDetailItem label="Status" value={formatLeadStatus(selectedLead.status)} />
                <SimpleDetailItem label="Source" value={selectedLead.source} />
                <SimpleDetailItem label="Budget" value={selectedLead.budget?.toString() ?? "-"} />
                <SimpleDetailItem label="Area" value={selectedLead.area ?? "-"} />
                <SimpleDetailItem label="Location" value={selectedLead.location ?? "-"} />
                <SimpleDetailItem label="Created" value={new Date(selectedLead.created_at).toLocaleString()} />
                <SimpleDetailItem label="Updated" value={new Date(selectedLead.updated_at).toLocaleString()} />
              </dl>

              <div className="mt-5 border-t border-[#EAE7E2] pt-4">
                <p className="text-xs uppercase tracking-widest text-gray-500">Notes</p>
                <p className="mt-1 text-sm text-[#1A1A1A] whitespace-pre-wrap">{selectedLead.notes ?? "-"}</p>
              </div>

              <div className="mt-5 border-t border-[#EAE7E2] pt-4">
                <p className="text-xs uppercase tracking-widest text-gray-500">Custom Fields</p>
                {Object.keys(selectedLead.custom_fields ?? {}).length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">No custom fields</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {Object.entries(selectedLead.custom_fields ?? {}).map(([key, value]) => (
                      <div
                        key={key}
                        className="flex items-start justify-between gap-4 rounded-md border border-[#EAE7E2] bg-[#FAF9F7] px-3 py-2"
                      >
                        <p className="text-xs uppercase tracking-wider text-gray-500">{formatCustomFieldLabel(key)}</p>
                        <p className="text-sm text-[#1A1A1A] text-right break-all">
                          {value === null || value === undefined || value === "" ? "-" : String(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-[#EAE7E2] pt-4">
                <p className="text-xs uppercase tracking-widest text-gray-500">Activity Audit Trail</p>
                {selectedLeadStatusLogs.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">No status transition logs yet.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {selectedLeadStatusLogs.map((log) => (
                      <div key={log.id} className="rounded-md border border-[#EAE7E2] bg-[#FAF9F7] px-3 py-2">
                        <p className="text-sm text-[#1A1A1A]">
                          {formatLeadStatus(log.previous_status)} {"->"} {formatLeadStatus(log.new_status)}
                        </p>
                        <p className="mt-1 text-xs text-gray-600">
                          {new Date(log.created_at).toLocaleString()} • by {log.changed_by}
                        </p>
                        {log.change_note && <p className="mt-1 text-xs text-gray-700">{log.change_note}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

async function updateLeadStatusAction(formData: FormData) {
  "use server";
  const { profile } = await requireActiveAgent();
  const adminClient = createAdminClient();
  const leadId = String(formData.get("lead_id") ?? "");
  const targetStatus = String(formData.get("target_status") ?? "") as LeadStatus;
  const transitionNote = normalizeOptional(String(formData.get("transition_note") ?? ""));
  const returnQuery = String(formData.get("return_query") ?? "");
  const returnUrl = `/dashboard/leads${returnQuery ? `?${returnQuery}` : ""}`;

  if (!leadId || !leadStatuses.includes(targetStatus)) {
    redirect(`${returnUrl}${returnQuery ? "&" : "?"}error=Invalid%20lead%20status%20update.`);
  }

  const { data: lead } = await adminClient
    .from("leads")
    .select("id,status,assigned_agent_id")
    .eq("id", leadId)
    .eq("assigned_agent_id", profile.id)
    .maybeSingle<{ id: string; status: LeadStatus; assigned_agent_id: string }>();

  if (!lead) {
    redirect(`${returnUrl}${returnQuery ? "&" : "?"}error=Lead%20not%20accessible.`);
  }

  const allowedTargets = getQuickStatusTargets(lead.status);
  if (!allowedTargets.includes(targetStatus)) {
    redirect(`${returnUrl}${returnQuery ? "&" : "?"}error=Status%20transition%20not%20allowed.`);
  }

  const { data: settings } = await adminClient
    .from("crm_settings")
    .select("mandatory_transition_notes,close_lost_requires_activity")
    .eq("id", true)
    .maybeSingle<{ mandatory_transition_notes: boolean; close_lost_requires_activity: boolean }>();

  if ((settings?.mandatory_transition_notes ?? true) && !transitionNote) {
    redirect(`${returnUrl}${returnQuery ? "&" : "?"}error=Transition%20note%20is%20required%20by%20policy.`);
  }

  if ((settings?.close_lost_requires_activity ?? true) && (targetStatus === "closed" || targetStatus === "lost")) {
    const [{ count: activityCount = 0 }, { count: completedTaskCount = 0 }] = await Promise.all([
      adminClient
        .from("lead_follow_up_activities")
        .select("*", { count: "exact", head: true })
        .eq("lead_id", leadId),
      adminClient
        .from("follow_up_tasks")
        .select("*", { count: "exact", head: true })
        .eq("lead_id", leadId)
        .eq("status", "completed"),
    ]);

    if (activityCount === 0 || completedTaskCount === 0) {
      redirect(
        `${returnUrl}${returnQuery ? "&" : "?"}error=Closing%20or%20losing%20a%20lead%20requires%20activity%20and%20completed%20follow-up.`,
      );
    }
  }

  const { error } = await adminClient
    .from("leads")
    .update({ status: targetStatus })
    .eq("id", leadId)
    .eq("assigned_agent_id", profile.id);

  if (error) {
    redirect(`${returnUrl}${returnQuery ? "&" : "?"}error=${encodeURIComponent(error.message)}`);
  }

  await adminClient.from("lead_status_change_logs").insert({
    lead_id: leadId,
    previous_status: lead.status,
    new_status: targetStatus,
    changed_by: profile.id,
    change_note: transitionNote,
  });

  revalidatePath("/dashboard/leads");
  redirect(`${returnUrl}${returnQuery ? "&" : "?"}message=Lead%20status%20updated.`);
}

async function signOutAction() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

function getQuickStatusTargets(status: LeadStatus): LeadStatus[] {
  return leadStatuses.filter((s) => s !== status);
}

function normalizeOptional(value: string) {
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function formatCustomFieldLabel(key: string) {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function SimpleDetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-widest text-gray-500">{label}</dt>
      <dd className="mt-1 text-sm text-[#1A1A1A] break-words">{value}</dd>
    </div>
  );
}
