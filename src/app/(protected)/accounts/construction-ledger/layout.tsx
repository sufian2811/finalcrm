import { requireActiveStaffRole } from "@/lib/auth/guards";
import { fetchConstructionProjects } from "@/lib/accounts/construction-projects";
import { ConstructionLedgerProjectNav } from "@/components/accounts/construction-ledger-project-nav";

type ConstructionLedgerLayoutProps = {
  children: React.ReactNode;
};

export default async function ConstructionLedgerLayout({ children }: ConstructionLedgerLayoutProps) {
  await requireActiveStaffRole("accounts");
  const projects = await fetchConstructionProjects();

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <ConstructionLedgerProjectNav projects={projects} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
