export function buildAgentReportUrl(options: { agentEmails?: string[]; detail?: "full" | "summary" } = {}) {
  const params = new URLSearchParams();
  const agentEmails = options.agentEmails?.filter(Boolean) ?? [];
  if (agentEmails.length > 0) {
    params.set("agents", agentEmails.join(","));
  }
  if (options.detail === "summary") {
    params.set("detail", "summary");
  }
  const query = params.toString();
  return `/api/admin/reports/agents/pdf${query ? `?${query}` : ""}`;
}

/** Full and summary download buttons for the complete agent report. */
export function AgentReportDownloadLinks({ agentCount }: { agentCount: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={buildAgentReportUrl()}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
      >
        Download Complete Report (PDF)
      </a>
      <a
        href={buildAgentReportUrl({ detail: "summary" })}
        className="inline-flex h-10 items-center justify-center rounded-lg border border-[#2A6478] px-5 text-sm text-[#2A6478] hover:bg-[#EAF2F5]"
      >
        Summary Only
      </a>
      <span className="text-xs text-gray-500">
        {agentCount} agent{agentCount === 1 ? "" : "s"} • every timestamp in the report comes from the CRM audit log
      </span>
    </div>
  );
}

/** Per-agent download, rendered beside each row of the agent performance list. */
export function AgentReportRowLink({ email }: { email: string }) {
  return (
    <a
      href={buildAgentReportUrl({ agentEmails: [email] })}
      className="inline-flex h-7 items-center justify-center rounded-md border border-[#D6D1CA] bg-white px-2.5 text-[11px] text-[#2A6478] hover:border-[#2A6478] hover:bg-[#EAF2F5]"
      title={`Download the complete report for ${email}`}
    >
      PDF
    </a>
  );
}
