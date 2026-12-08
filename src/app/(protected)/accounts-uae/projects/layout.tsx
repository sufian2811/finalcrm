import { requireActiveStaffRole } from "@/lib/auth/guards";
import { fetchUaeProjects } from "@/lib/accounts/uae-projects";
import { UaeProjectNav } from "@/components/accounts/uae-project-nav";

type UaeProjectsLayoutProps = {
  children: React.ReactNode;
};

export default async function UaeProjectsLayout({ children }: UaeProjectsLayoutProps) {
  await requireActiveStaffRole("accounts_uae");
  const projects = await fetchUaeProjects();

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <UaeProjectNav projects={projects} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
