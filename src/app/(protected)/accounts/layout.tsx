import { requireAccounts } from "@/lib/auth/guards";
import { StaffConsoleLayout } from "@/components/shared/staff-console-layout";

type AccountsLayoutProps = {
  children: React.ReactNode;
};

export default async function AccountsLayout({ children }: AccountsLayoutProps) {
  const { profile } = await requireAccounts();

  return (
    <StaffConsoleLayout
      profile={profile}
      consoleTitle="Account Pak"
      consoleSubtitle="Pakistan income and expense with mandatory slips"
      navItems={[
        { href: "/accounts/dashboard", label: "Dashboard" },
        { href: "/accounts/transactions", label: "All Transactions" },
        { href: "/accounts/construction-ledger", label: "Construction Ledger" },
      ]}
    >
      {children}
    </StaffConsoleLayout>
  );
}
