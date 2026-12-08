"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

/** Renders inside a <Link>, so it reflects that link's own navigation state. */
function NavPendingDot({ isActive }: { isActive: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`ml-2 inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 ${
        isActive ? "border-white/40 border-t-white" : "border-[#2A6478]/30 border-t-[#2A6478]"
      }`}
    />
  );
}

type NavItem = {
  href: string;
  label: string;
  badgeCount?: number;
};

type AdminSidebarNavProps = {
  items: NavItem[];
};

export function AdminSidebarNav({ items }: AdminSidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="mt-5 space-y-1.5">
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-base transition ${
              isActive
                ? "bg-[#2A6478] text-white shadow-sm"
                : "text-[#1A1A1A] hover:bg-[#F4F1ED]"
            }`}
          >
            <span className="flex items-center">
              {item.label}
              <NavPendingDot isActive={isActive} />
            </span>
            {!!item.badgeCount && item.badgeCount > 0 && (
              <span
                className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-[#2A6478]/10 text-[#2A6478]"
                }`}
              >
                {item.badgeCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
