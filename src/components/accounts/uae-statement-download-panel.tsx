"use client";

import { useState } from "react";

type UaeStatementDownloadPanelProps = {
  typeFilter: string;
  statusFilter: string;
  dateFrom: string;
  dateTo: string;
  projectId?: string;
  scope?: "all_projects";
};

function buildDownloadUrl(input: {
  period: "week" | "month" | "custom";
  format: "csv" | "pdf";
  typeFilter: string;
  statusFilter: string;
  dateFrom?: string;
  dateTo?: string;
  projectId?: string;
  scope?: "all_projects";
}) {
  const params = new URLSearchParams();
  params.set("period", input.period);
  params.set("format", input.format);
  if (input.scope === "all_projects") params.set("scope", "all_projects");
  if (input.projectId) params.set("project_id", input.projectId);
  if (input.typeFilter !== "all") params.set("type", input.typeFilter);
  if (input.statusFilter !== "all") params.set("status", input.statusFilter);
  if (input.period === "custom") {
    if (input.dateFrom) params.set("date_from", input.dateFrom);
    if (input.dateTo) params.set("date_to", input.dateTo);
  }
  return `/api/accounts-uae/statement?${params.toString()}`;
}

function DownloadPair({
  csvUrl,
  pdfUrl,
}: {
  csvUrl: string;
  pdfUrl: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={csvUrl}
        className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-4 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
      >
        CSV
      </a>
      <a
        href={pdfUrl}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-4 text-sm text-white hover:bg-[#1E4F63]"
      >
        PDF
      </a>
    </div>
  );
}

export function UaeStatementDownloadPanel({
  typeFilter,
  statusFilter,
  dateFrom,
  dateTo,
  projectId,
  scope,
}: UaeStatementDownloadPanelProps) {
  const [customFrom, setCustomFrom] = useState(dateFrom);
  const [customTo, setCustomTo] = useState(dateTo);

  const weekCsvUrl = buildDownloadUrl({
    period: "week",
    format: "csv",
    typeFilter,
    statusFilter,
    projectId,
    scope,
  });
  const weekPdfUrl = buildDownloadUrl({
    period: "week",
    format: "pdf",
    typeFilter,
    statusFilter,
    projectId,
    scope,
  });
  const monthCsvUrl = buildDownloadUrl({
    period: "month",
    format: "csv",
    typeFilter,
    statusFilter,
    projectId,
    scope,
  });
  const monthPdfUrl = buildDownloadUrl({
    period: "month",
    format: "pdf",
    typeFilter,
    statusFilter,
    projectId,
    scope,
  });
  const customCsvUrl = buildDownloadUrl({
    period: "custom",
    format: "csv",
    typeFilter,
    statusFilter,
    dateFrom: customFrom,
    dateTo: customTo,
    projectId,
    scope,
  });
  const customPdfUrl = buildDownloadUrl({
    period: "custom",
    format: "pdf",
    typeFilter,
    statusFilter,
    dateFrom: customFrom,
    dateTo: customTo,
    projectId,
    scope,
  });

  const customReady = Boolean(customFrom && customTo);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-[#1A1A1A]">Last 1 week</p>
            <p className="mt-1 text-xs text-gray-500">Quick export for the previous 7 days.</p>
          </div>
          <DownloadPair csvUrl={weekCsvUrl} pdfUrl={weekPdfUrl} />
        </div>

        <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-[#1A1A1A]">Last 1 month</p>
            <p className="mt-1 text-xs text-gray-500">Quick export for the previous 30 days.</p>
          </div>
          <DownloadPair csvUrl={monthCsvUrl} pdfUrl={monthPdfUrl} />
        </div>
      </div>

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-3">
        <div>
          <p className="text-sm font-medium text-[#1A1A1A]">Custom date range</p>
          <p className="mt-1 text-xs text-gray-500">
            Specify your own start and end dates for the statement export.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs uppercase tracking-widest text-gray-500">Date From</span>
            <input
              type="date"
              value={customFrom}
              onChange={(event) => setCustomFrom(event.target.value)}
              className="h-10 w-full rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs uppercase tracking-widest text-gray-500">Date To</span>
            <input
              type="date"
              value={customTo}
              onChange={(event) => setCustomTo(event.target.value)}
              className="h-10 w-full rounded-lg border border-[#CEC8BF] px-3.5 text-sm bg-white shadow-sm"
            />
          </label>
        </div>
        <div className={customReady ? "" : "pointer-events-none opacity-50"}>
          <DownloadPair csvUrl={customCsvUrl} pdfUrl={customPdfUrl} />
        </div>
      </div>

      <p className="text-xs text-gray-500">
        PDF statements use Searock branding and include approved income/expense totals. Exports
        respect the current type and status filters on this page.
      </p>
    </div>
  );
}
