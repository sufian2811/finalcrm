import type { LeadStatus } from "@/lib/auth/types";

/**
 * Pipeline order, matching the `public.lead_status` enum declaration order in
 * Postgres. Ordering a query by `status` therefore produces this same order,
 * which is what the agent calling queue relies on: leads that still need a call
 * sort above the ones that are already settled.
 */
export const LEAD_STATUSES: LeadStatus[] = [
  "new",
  "assigned",
  "ringing",
  "switched_off",
  "whatsapp_contacted",
  "follow_up",
  "interested",
  "call_denied",
  "invalid_number",
  "closed",
  "lost",
];

/** Statuses that keep a lead in the agent's calling queue. */
export const OPEN_LEAD_STATUSES: LeadStatus[] = [
  "new",
  "assigned",
  "ringing",
  "switched_off",
  "whatsapp_contacted",
  "follow_up",
  "interested",
];

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "new",
  assigned: "assigned",
  ringing: "ringing",
  switched_off: "switched off",
  whatsapp_contacted: "whatsapp contacted",
  follow_up: "follow up",
  interested: "interested",
  call_denied: "call denied",
  invalid_number: "invalid number",
  closed: "closed",
  lost: "lost",
};

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as string[]).includes(value);
}

export function formatLeadStatus(status: LeadStatus | string) {
  return LEAD_STATUS_LABELS[status as LeadStatus] ?? String(status).replace(/_/g, " ");
}

export function getLeadStatusClasses(status: LeadStatus | string) {
  switch (status) {
    case "new":
      return "bg-blue-50 text-blue-700";
    case "assigned":
      return "bg-indigo-50 text-indigo-700";
    case "ringing":
      return "bg-sky-50 text-sky-700";
    case "switched_off":
      return "bg-slate-100 text-slate-700";
    case "whatsapp_contacted":
      return "bg-teal-50 text-teal-700";
    case "follow_up":
      return "bg-amber-50 text-amber-700";
    case "interested":
      return "bg-emerald-50 text-emerald-700";
    case "call_denied":
      return "bg-orange-50 text-orange-700";
    case "invalid_number":
      return "bg-stone-100 text-stone-700";
    case "closed":
      return "bg-green-100 text-green-700";
    case "lost":
      return "bg-rose-50 text-rose-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}
