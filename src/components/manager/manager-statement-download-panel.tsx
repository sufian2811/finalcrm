"use client";

import { useState } from "react";
import type { ManagerAccountsModuleKey } from "@/lib/manager/module-accounts-config";

type ManagerStatementDownloadPanelProps = {
  module: ManagerAccountsModuleKey;
  typeFilter: string;
  statusFilter: string;
  dateFrom: string;
  dateTo: string;
};

function buildDownloadUrl(input: {
  module: ManagerAccountsModuleKey;
  period: "week" | "month" | "custom";
  typeFilter: string;
  statusFilter: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const params = new URLSearchParams();
  params.set("module", input.module);
  params.set("period", input.period);
  params.set("format", "pdf");
  if (input.typeFilter !== "all") params.set("type", input.typeFilter);
  if (input.statusFilter !== "all") params.set("status", input.statusFilter);
  if (input.period === "custom") {
    if (input.dateFrom) params.set("date_from", input.dateFrom);
    if (input.dateTo) params.set("date_to", input.dateTo);
  }
  return `/api/manager/statement?${params.toString()}`;
}

export function ManagerStatementDownloadPanel({
  module,
  typeFilter,
  statusFilter,
  dateFrom,
  dateTo,
}: ManagerStatementDownloadPanelProps) {
  const [customFrom, setCustomFrom] = useState(dateFrom);
  const [customTo, setCustomTo] = useState(dateTo);
  const customReady = Boolean(customFrom && customTo);

  const periods = [
    { label: "Last 1 week", period: "week" as const },
    { label: "Last 1 month", period: "month" as const },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {periods.map((item) => (
          <div key={item.period} className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-3">
            <div>
              <p className="text-sm font-medium text-[#1A1A1A]">{item.label}</p>
              <p className="mt-1 text-xs text-gray-500">Download a branded PDF account statement.</p>
            </div>
            <a
              href={buildDownloadUrl({
                module,
                period: item.period,
                typeFilter,
                statusFilter,
              })}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
            >
              Download PDF
            </a>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-4 space-y-3">
        <div>
          <p className="text-sm font-medium text-[#1A1A1A]">Custom date range</p>
          <p className="mt-1 text-xs text-gray-500">Choose your own dates for the PDF statement export.</p>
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
        <a
          href={buildDownloadUrl({
            module,
            period: "custom",
            typeFilter,
            statusFilter,
            dateFrom: customFrom,
            dateTo: customTo,
          })}
          className={`inline-flex h-10 items-center justify-center rounded-lg px-5 text-sm ${
            customReady
              ? "bg-[#1A1A1A] text-white hover:bg-black"
              : "pointer-events-none bg-gray-200 text-gray-400"
          }`}
        >
          Download custom PDF
        </a>
      </div>

      <p className="text-xs text-gray-500">
        Statement PDFs use Searock branding and show approved totals only. Exports respect the
        current type and status filters on this page.
      </p>
    </div>
  );
}
