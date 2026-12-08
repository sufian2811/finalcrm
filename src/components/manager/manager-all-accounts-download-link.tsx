type ManagerAllAccountsDownloadLinkProps = {
  statusFilter: string;
  typeFilter: string;
  dateFrom: string;
  dateTo: string;
  account: string;
  moduleFilter: string;
};

function buildDownloadUrl(input: ManagerAllAccountsDownloadLinkProps) {
  const params = new URLSearchParams();
  if (input.statusFilter !== "all") params.set("status", input.statusFilter);
  if (input.typeFilter !== "all") params.set("type", input.typeFilter);
  if (input.dateFrom) params.set("date_from", input.dateFrom);
  if (input.dateTo) params.set("date_to", input.dateTo);
  if (input.account) params.set("account", input.account);
  if (input.moduleFilter !== "all") params.set("module", input.moduleFilter);
  return `/api/manager/accounts-history/pdf?${params.toString()}`;
}

export function ManagerAllAccountsDownloadLink(props: ManagerAllAccountsDownloadLinkProps) {
  return (
    <a
      href={buildDownloadUrl(props)}
      className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2A6478] px-5 text-sm text-white hover:bg-[#1E4F63]"
    >
      Download PDF
    </a>
  );
}
