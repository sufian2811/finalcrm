import { requireManager } from "@/lib/auth/guards";
import { StaffConsoleLayout } from "@/components/shared/staff-console-layout";

type ManagerLayoutProps = {
  children: React.ReactNode;
};

export default async function ManagerLayout({ children }: ManagerLayoutProps) {
  const { profile } = await requireManager();

  return (
    <StaffConsoleLayout
      profile={profile}
      consoleTitle="Manager Console"
      consoleSubtitle="Reports and account office approvals"
      navItems={[
        { href: "/manager/dashboard", label: "Dashboard" },
        { href: "/manager/dashboard/accounts-uae", label: "Accounts UAE" },
        { href: "/manager/dashboard/accounts-pak", label: "Account Pak" },
        { href: "/manager/accounts", label: "All Accounts" },
      ]}
    >
      {children}
    </StaffConsoleLayout>
  );
}
