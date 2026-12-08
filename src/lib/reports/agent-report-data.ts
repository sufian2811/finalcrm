import type {
  AppNotification,
  FollowUpTask,
  Lead,
  LeadAssignmentLog,
  LeadFollowUpActivity,
  LeadStatus,
  Profile,
} from "@/lib/auth/types";

export type LeadStatusChangeLog = {
  id: string;
  lead_id: string;
  previous_status: LeadStatus;
  new_status: LeadStatus;
  changed_by: string;
  change_note: string | null;
  created_at: string;
};

export type AgentReportFilters = {
  /** Lower-cased agent emails. Empty means every agent profile. */
  agentEmails: string[];
  /** Include the full per-lead register appendix (can run to hundreds of pages). */
  includeLeadRegister: boolean;
};

export type AgentReportAgent = {
  profile: Profile;
  leads: Lead[];
  statusChanges: LeadStatusChangeLog[];
  followUpTasks: FollowUpTask[];
  activities: LeadFollowUpActivity[];
  assignmentLogs: LeadAssignmentLog[];
  notifications: AppNotification[];
};

export type AgentReportData = {
  generatedAt: string;
  timezone: string;
  companyName: string;
  filters: AgentReportFilters;
  agents: AgentReportAgent[];
  /** Lead id -> lead name, covering leads referenced by logs but no longer assigned to the agent. */
  leadNameById: Record<string, string>;
  /** Profile id -> display label, for "created by" / "assigned by" columns. */
  actorLabels: Record<string, string>;
  missingEmails: string[];
};

export type AgentReportQueryResult = {
  data: unknown[] | null;
  error: { message: string } | null;
};

/**
 * The slice of the Supabase query builder this module uses. Declaring it
 * structurally lets the CLI generator drive the same code with a plain
 * PostgREST client instead of the Supabase SDK.
 */
export type AgentReportQuery = {
  select: (columns: string) => AgentReportQuery;
  eq: (column: string, value: unknown) => AgentReportQuery;
  in: (column: string, values: readonly unknown[]) => AgentReportQuery;
  order: (column: string, options?: { ascending?: boolean }) => AgentReportQuery;
  range: (from: number, to: number) => PromiseLike<AgentReportQueryResult>;
  maybeSingle: () => PromiseLike<{
    data: Record<string, unknown> | null;
    error: { message: string } | null;
  }>;
  then: <TResult>(onfulfilled: (value: AgentReportQueryResult) => TResult) => PromiseLike<TResult>;
};

export type AgentReportClient = {
  from: (table: string) => AgentReportQuery;
};

type CrmReportSettings = {
  company_name: string | null;
  timezone: string | null;
};

export const AGENT_REPORT_PAGE_SIZE = 1000;

/**
 * Supabase caps a single REST response at 1000 rows, and a busy agent can hold
 * several thousand leads, so every list in this report is read page by page.
 */
export async function fetchAllRows<T>(
  buildQuery: () => AgentReportQuery,
  pageSize = AGENT_REPORT_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await buildQuery().range(offset, offset + pageSize - 1);
    if (error) {
      throw new Error(error.message);
    }
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
  }

  return rows;
}

export function normaliseAgentEmails(emails: string[]) {
  return [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
}

export async function loadAgentReportData(
  adminClient: AgentReportClient,
  filters: AgentReportFilters,
): Promise<AgentReportData> {
  const requestedEmails = normaliseAgentEmails(filters.agentEmails);

  let profileQuery = adminClient
    .from("profiles")
    .select("id,email,display_name,role,status,is_primary_admin,created_at,updated_at");

  if (requestedEmails.length > 0) {
    profileQuery = profileQuery.in("email", requestedEmails);
  } else {
    profileQuery = profileQuery.eq("role", "agent");
  }

  const { data: profileRows, error: profileError } = await profileQuery.order("email", {
    ascending: true,
  });

  if (profileError) {
    throw new Error(profileError.message);
  }

  const profiles = (profileRows ?? []) as Profile[];
  const foundEmails = new Set(profiles.map((profile) => profile.email.toLowerCase()));
  const missingEmails = requestedEmails.filter((email) => !foundEmails.has(email));

  // Keep the caller's ordering when explicit emails were requested.
  const orderedProfiles = requestedEmails.length > 0
    ? requestedEmails
        .map((email) => profiles.find((profile) => profile.email.toLowerCase() === email))
        .filter((profile): profile is Profile => Boolean(profile))
    : profiles;

  const agentIds = orderedProfiles.map((profile) => profile.id);

  const settingsPromise = adminClient
    .from("crm_settings")
    .select("company_name,timezone")
    .eq("id", true)
    .maybeSingle()
    .then(({ data }) => data as CrmReportSettings | null);

  const emptyAgent = (profile: Profile): AgentReportAgent => ({
    profile,
    leads: [],
    statusChanges: [],
    followUpTasks: [],
    activities: [],
    assignmentLogs: [],
    notifications: [],
  });

  if (agentIds.length === 0) {
    const settings = await settingsPromise;
    return {
      generatedAt: new Date().toISOString(),
      timezone: settings?.timezone ?? "Asia/Karachi",
      companyName: settings?.company_name ?? "Real Estate CRM",
      filters: { ...filters, agentEmails: requestedEmails },
      agents: [],
      leadNameById: {},
      actorLabels: {},
      missingEmails,
    };
  }

  const [settings, leads, statusChanges, followUpTasks, activities, assignmentLogs, notifications] =
    await Promise.all([
      settingsPromise,
      fetchAllRows<Lead>(() =>
        adminClient
          .from("leads")
          .select("*")
          .in("assigned_agent_id", agentIds)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows<LeadStatusChangeLog>(() =>
        adminClient
          .from("lead_status_change_logs")
          .select("*")
          .in("changed_by", agentIds)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows<FollowUpTask>(() =>
        adminClient
          .from("follow_up_tasks")
          .select("*")
          .in("assigned_agent_id", agentIds)
          .order("scheduled_for", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows<LeadFollowUpActivity>(() =>
        adminClient
          .from("lead_follow_up_activities")
          .select("*")
          .in("actor_id", agentIds)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows<LeadAssignmentLog>(() =>
        adminClient
          .from("lead_assignment_logs")
          .select("*")
          .in("new_agent_id", agentIds)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
      ),
      fetchAllRows<AppNotification>(() =>
        adminClient
          .from("notifications")
          .select("*")
          .in("user_id", agentIds)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
      ),
    ]);

  const leadNameById: Record<string, string> = {};
  for (const lead of leads) {
    leadNameById[lead.id] = lead.full_name;
  }

  // Logs can point at leads that have since been reassigned, so resolve the gaps.
  const unknownLeadIds = [
    ...new Set(
      [
        ...statusChanges.map((row) => row.lead_id),
        ...followUpTasks.map((row) => row.lead_id),
        ...activities.map((row) => row.lead_id),
        ...assignmentLogs.map((row) => row.lead_id),
      ].filter((leadId) => leadId && !leadNameById[leadId]),
    ),
  ];

  for (let index = 0; index < unknownLeadIds.length; index += AGENT_REPORT_PAGE_SIZE) {
    const chunk = unknownLeadIds.slice(index, index + AGENT_REPORT_PAGE_SIZE);
    const { data } = await adminClient.from("leads").select("id,full_name").in("id", chunk);
    for (const row of (data ?? []) as Array<{ id: string; full_name: string }>) {
      leadNameById[row.id] = row.full_name;
    }
  }

  const actorIds = [
    ...new Set(
      [
        ...leads.map((lead) => lead.created_by),
        ...assignmentLogs.map((row) => row.assigned_by),
        ...assignmentLogs.map((row) => row.previous_agent_id),
        ...followUpTasks.map((row) => row.created_by),
      ].filter((value): value is string => Boolean(value)),
    ),
  ];

  const actorLabels: Record<string, string> = {};
  for (let index = 0; index < actorIds.length; index += AGENT_REPORT_PAGE_SIZE) {
    const chunk = actorIds.slice(index, index + AGENT_REPORT_PAGE_SIZE);
    const { data } = await adminClient.from("profiles").select("id,email,display_name").in("id", chunk);
    for (const row of (data ?? []) as Array<{ id: string; email: string; display_name: string | null }>) {
      actorLabels[row.id] = row.display_name?.trim() || row.email;
    }
  }

  const agents = orderedProfiles.map((profile) => {
    const agent = emptyAgent(profile);
    agent.leads = leads.filter((lead) => lead.assigned_agent_id === profile.id);
    agent.statusChanges = statusChanges.filter((row) => row.changed_by === profile.id);
    agent.followUpTasks = followUpTasks.filter((row) => row.assigned_agent_id === profile.id);
    agent.activities = activities.filter((row) => row.actor_id === profile.id);
    agent.assignmentLogs = assignmentLogs.filter((row) => row.new_agent_id === profile.id);
    agent.notifications = notifications.filter((row) => row.user_id === profile.id);
    return agent;
  });

  return {
    generatedAt: new Date().toISOString(),
    timezone: settings?.timezone ?? "Asia/Karachi",
    companyName: settings?.company_name ?? "Real Estate CRM",
    filters: { ...filters, agentEmails: requestedEmails },
    agents,
    leadNameById,
    actorLabels,
    missingEmails,
  };
}
