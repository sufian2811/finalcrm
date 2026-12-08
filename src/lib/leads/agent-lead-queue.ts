import { LEAD_STATUSES, isLeadStatus } from "@/lib/leads/lead-statuses";

export type AgentLeadFilters = {
  status: string;
  source: string;
  area: string;
  budgetMin: string;
  budgetMax: string;
  q: string;
};

export const EMPTY_AGENT_LEAD_FILTERS: AgentLeadFilters = {
  status: "all",
  source: "",
  area: "",
  budgetMin: "",
  budgetMax: "",
  q: "",
};

function readParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

export function parseAgentLeadFilters(
  params: Record<string, string | string[] | undefined>,
): AgentLeadFilters {
  const status = readParam(params.status);
  return {
    status: status === "all" || isLeadStatus(status) ? status || "all" : "all",
    source: readParam(params.source),
    area: readParam(params.area),
    budgetMin: readParam(params.budget_min),
    budgetMax: readParam(params.budget_max),
    q: readParam(params.q),
  };
}

/** Rebuilds the filters from the `return=` query string carried by detail pages. */
export function parseAgentLeadFiltersFromQuery(query: string): AgentLeadFilters {
  const search = new URLSearchParams(query);
  return parseAgentLeadFilters(Object.fromEntries(search.entries()));
}

export function buildAgentLeadQueryString(filters: AgentLeadFilters) {
  const search = new URLSearchParams();
  const entries: Array<[string, string]> = [
    ["status", filters.status],
    ["source", filters.source],
    ["area", filters.area],
    ["budget_min", filters.budgetMin],
    ["budget_max", filters.budgetMax],
    ["q", filters.q],
  ];
  for (const [key, value] of entries) {
    if (value && value.trim().length > 0) {
      search.set(key, value);
    }
  }
  return search.toString();
}

export function escapeIlike(value: string) {
  return value.replace(/[%_]/g, "\\$&");
}

type FilterableQuery = {
  eq: (column: string, value: unknown) => FilterableQuery;
  ilike: (column: string, pattern: string) => FilterableQuery;
  gte: (column: string, value: unknown) => FilterableQuery;
  lte: (column: string, value: unknown) => FilterableQuery;
  or: (filter: string) => FilterableQuery;
};

/**
 * Generic in the caller's builder type so the Supabase query keeps its own
 * methods (`.returns()`, `.limit()`, ...) after filtering.
 */
export function applyAgentLeadFilters<T>(query: T, filters: AgentLeadFilters): T {
  let next = query as unknown as FilterableQuery;
  if (filters.status !== "all") next = next.eq("status", filters.status);
  if (filters.source) next = next.ilike("source", `%${filters.source}%`);
  if (filters.area) next = next.ilike("area", `%${filters.area}%`);
  if (filters.budgetMin) next = next.gte("budget", Number(filters.budgetMin));
  if (filters.budgetMax) next = next.lte("budget", Number(filters.budgetMax));
  if (filters.q) {
    const term = escapeIlike(filters.q);
    next = next.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`);
  }
  return next as unknown as T;
}

type OrderableQuery = {
  order: (column: string, options?: { ascending?: boolean }) => OrderableQuery;
};

/**
 * Calling-queue order: pipeline status first (the enum sorts new -> assigned ->
 * ringing -> ... -> lost), then oldest lead first. A lead the agent has just
 * worked therefore drops below the ones still waiting for a call, instead of
 * jumping back to the top the way `updated_at desc` made it.
 */
export function applyAgentLeadQueueOrder<T>(query: T): T {
  return (query as unknown as OrderableQuery)
    .order("status", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true }) as unknown as T;
}

export type QueueLead = { id: string; full_name: string };

type LeadQueueBuilder = {
  eq: (column: string, value: unknown) => LeadQueueBuilder;
  ilike: (column: string, pattern: string) => LeadQueueBuilder;
  gte: (column: string, value: unknown) => LeadQueueBuilder;
  lte: (column: string, value: unknown) => LeadQueueBuilder;
  or: (filter: string) => LeadQueueBuilder;
  order: (column: string, options?: { ascending?: boolean }) => LeadQueueBuilder;
  limit: (count: number) => PromiseLike<{
    data: QueueLead[] | null;
    error: { message: string } | null;
  }>;
};

export type LeadQueueClient = {
  from: (table: string) => { select: (columns: string) => LeadQueueBuilder };
};

/**
 * The lead the agent should call next: the top of their current queue, skipping
 * the one they just finished with.
 */
export async function findNextQueueLead(
  adminClient: unknown,
  agentId: string,
  filters: AgentLeadFilters,
  excludeLeadId: string,
): Promise<QueueLead | null> {
  const client = adminClient as LeadQueueClient;
  const base = client.from("leads").select("id,full_name").eq("assigned_agent_id", agentId);
  const ordered = applyAgentLeadQueueOrder(applyAgentLeadFilters(base, filters));

  // Fetch two, so the lead just worked can be skipped if it is still on top.
  const { data } = await ordered.limit(2);

  return (data ?? []).find((lead) => lead.id !== excludeLeadId) ?? null;
}

export const AGENT_LEAD_STATUS_OPTIONS: string[] = ["all", ...LEAD_STATUSES];
