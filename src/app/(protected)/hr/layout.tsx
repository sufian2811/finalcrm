import { requireHr } from "@/lib/auth/guards";
import { StaffConsoleLayout } from "@/components/shared/staff-console-layout";

type HrLayoutProps = {
  children: React.ReactNode;
};

export default async function HrLayout({ children }: HrLayoutProps) {
  const { profile } = await requireHr();

  return (
    <StaffConsoleLayout
      profile={profile}
      consoleTitle="HR Console"
      consoleSubtitle="Employee forms and records"
      navItems={[
        { href: "/hr/dashboard", label: "Dashboard" },
        { href: "/hr/employees", label: "Employees" },
        { href: "/hr/salary-slips", label: "Salary Slips" },
      ]}
    >
      {children}
    </StaffConsoleLayout>
  );
}
