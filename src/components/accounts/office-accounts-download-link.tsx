type OfficeAccountsDownloadLinkProps = {
  typeFilter: string;
  statusFilter: string;
  dateFrom: string;
  dateTo: string;
  format: "pdf" | "csv";
  label?: string;
};

function buildDownloadUrl(input: OfficeAccountsDownloadLinkProps) {
  const params = new URLSearchParams();
  params.set("period", "filtered");
  params.set("format", input.format);
  if (input.typeFilter !== "all") params.set("type", input.typeFilter);
  if (input.statusFilter !== "all") params.set("status", input.statusFilter);
  if (input.dateFrom) params.set("date_from", input.dateFrom);
  if (input.dateTo) params.set("date_to", input.dateTo);
  return `/api/accounts/statement?${params.toString()}`;
}

export function OfficeAccountsDownloadLink({
  format,
  label,
  ...filters
}: OfficeAccountsDownloadLinkProps) {
  const isPdf = format === "pdf";

  return (
    <a
      href={buildDownloadUrl({ ...filters, format })}
      className={
        isPdf
          ? "inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
          : "inline-flex h-10 items-center justify-center rounded-lg border border-[#E0DDD9] px-5 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
      }
    >
      {label ?? (isPdf ? "Download PDF" : "Download CSV")}
    </a>
  );
}
