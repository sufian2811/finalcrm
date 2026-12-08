import { requireAccountsUae } from "@/lib/auth/guards";
import { StaffConsoleLayout } from "@/components/shared/staff-console-layout";

type AccountsUaeLayoutProps = {
  children: React.ReactNode;
};

export default async function AccountsUaeLayout({ children }: AccountsUaeLayoutProps) {
  const { profile } = await requireAccountsUae();

  return (
    <StaffConsoleLayout
      profile={profile}
      consoleTitle="Accounts UAE"
      consoleSubtitle="UAE income and expense with mandatory slips"
      navItems={[
        { href: "/accounts-uae/dashboard", label: "Dashboard" },
        { href: "/accounts-uae/projects", label: "Projects" },
        { href: "/accounts-uae/transactions", label: "All Transactions" },
      ]}
    >
      {children}
    </StaffConsoleLayout>
  );
}
