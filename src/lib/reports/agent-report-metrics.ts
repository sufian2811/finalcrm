import type { LeadStatus } from "@/lib/auth/types";
import { LEAD_STATUSES } from "@/lib/leads/lead-statuses";
import type { AgentReportAgent } from "@/lib/reports/agent-report-data";

export const REPORT_PIPELINE_STAGES: LeadStatus[] = LEAD_STATUSES;

export type DailyActivityRow = {
  date: string;
  total: number;
  byNewStatus: Record<string, number>;
  firstAt: string;
  lastAt: string;
};

export type AgentMetrics = {
  assigned: number;
  byStatus: Record<LeadStatus, number>;
  bySource: Array<{ source: string; count: number }>;
  untouched: number;
  worked: number;
  closed: number;
  lost: number;
  openPipeline: number;
  conversionRate: number;
  lossRate: number;
  contactRate: number;
  statusUpdates: number;
  transitions: Array<{ transition: string; count: number }>;
  closedEver: number;
  firstLeadAssignedAt: string | null;
  lastLeadAssignedAt: string | null;
  firstStatusChangeAt: string | null;
  lastStatusChangeAt: string | null;
  lastTouchAt: string | null;
  activeDays: number;
  averageUpdatesPerActiveDay: number;
  dailyActivity: DailyActivityRow[];
  tasksTotal: number;
  tasksPending: number;
  tasksCompleted: number;
  tasksMissed: number;
  activitiesTotal: number;
  notificationsTotal: number;
  notificationsUnread: number;
  assignmentEvents: number;
};

function emptyStatusCounts() {
  return Object.fromEntries(REPORT_PIPELINE_STAGES.map((stage) => [stage, 0])) as Record<LeadStatus, number>;
}

function percentage(numerator: number, denominator: number) {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function minIso(values: Array<string | null | undefined>) {
  const sorted = values.filter((value): value is string => Boolean(value)).sort();
  return sorted[0] ?? null;
}

function maxIso(values: Array<string | null | undefined>) {
  const sorted = values.filter((value): value is string => Boolean(value)).sort();
  return sorted[sorted.length - 1] ?? null;
}

/** Calendar day of an ISO timestamp inside the report timezone. */
export function isoDayInZone(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function computeAgentMetrics(agent: AgentReportAgent, timeZone: string): AgentMetrics {
  const byStatus = emptyStatusCounts();
  const sourceCounts = new Map<string, number>();

  for (const lead of agent.leads) {
    if (byStatus[lead.status] === undefined) {
      byStatus[lead.status] = 0;
    }
    byStatus[lead.status] += 1;
    const source = lead.source || "unknown";
    sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
  }

  const assigned = agent.leads.length;
  const untouched = byStatus.new;
  const worked = assigned - untouched;
  const closed = byStatus.closed;
  const lost = byStatus.lost;
  const openPipeline = byStatus.assigned + byStatus.follow_up + byStatus.interested;

  const transitionCounts = new Map<string, number>();
  const dailyMap = new Map<string, DailyActivityRow>();
  let closedEver = 0;

  for (const change of agent.statusChanges) {
    const key = `${change.previous_status} -> ${change.new_status}`;
    transitionCounts.set(key, (transitionCounts.get(key) ?? 0) + 1);
    if (change.new_status === "closed") {
      closedEver += 1;
    }

    const day = isoDayInZone(change.created_at, timeZone);
    const existing = dailyMap.get(day);
    if (existing) {
      existing.total += 1;
      existing.byNewStatus[change.new_status] = (existing.byNewStatus[change.new_status] ?? 0) + 1;
      if (change.created_at < existing.firstAt) existing.firstAt = change.created_at;
      if (change.created_at > existing.lastAt) existing.lastAt = change.created_at;
    } else {
      dailyMap.set(day, {
        date: day,
        total: 1,
        byNewStatus: { [change.new_status]: 1 },
        firstAt: change.created_at,
        lastAt: change.created_at,
      });
    }
  }

  const dailyActivity = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const statusUpdates = agent.statusChanges.length;
  const activeDays = dailyActivity.length;

  const firstStatusChangeAt = minIso(agent.statusChanges.map((row) => row.created_at));
  const lastStatusChangeAt = maxIso(agent.statusChanges.map((row) => row.created_at));

  return {
    assigned,
    byStatus,
    bySource: [...sourceCounts.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source)),
    untouched,
    worked,
    closed,
    lost,
    openPipeline,
    conversionRate: percentage(closed, assigned),
    lossRate: percentage(lost, assigned),
    contactRate: percentage(worked, assigned),
    statusUpdates,
    transitions: [...transitionCounts.entries()]
      .map(([transition, count]) => ({ transition, count }))
      .sort((a, b) => b.count - a.count || a.transition.localeCompare(b.transition)),
    closedEver,
    firstLeadAssignedAt: minIso(agent.leads.map((lead) => lead.created_at)),
    lastLeadAssignedAt: maxIso(agent.leads.map((lead) => lead.created_at)),
    firstStatusChangeAt,
    lastStatusChangeAt,
    lastTouchAt: maxIso([
      lastStatusChangeAt,
      maxIso(agent.leads.map((lead) => lead.updated_at)),
      maxIso(agent.activities.map((row) => row.created_at)),
      maxIso(agent.followUpTasks.map((row) => row.completed_at)),
    ]),
    activeDays,
    averageUpdatesPerActiveDay: activeDays > 0 ? Math.round((statusUpdates / activeDays) * 10) / 10 : 0,
    dailyActivity,
    tasksTotal: agent.followUpTasks.length,
    tasksPending: agent.followUpTasks.filter((task) => task.status === "pending").length,
    tasksCompleted: agent.followUpTasks.filter((task) => task.status === "completed").length,
    tasksMissed: agent.followUpTasks.filter((task) => task.status === "missed").length,
    activitiesTotal: agent.activities.length,
    notificationsTotal: agent.notifications.length,
    notificationsUnread: agent.notifications.filter((row) => !row.is_read).length,
    assignmentEvents: agent.assignmentLogs.length,
  };
}

export function statusLabel(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
