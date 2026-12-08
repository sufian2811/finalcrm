"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ConstructionProject } from "@/lib/auth/types";

type ConstructionLedgerProjectNavProps = {
  projects: ConstructionProject[];
};

export function ConstructionLedgerProjectNav({ projects }: ConstructionLedgerProjectNavProps) {
  const pathname = usePathname();
  const overviewActive = pathname === "/accounts/construction-ledger";

  return (
    <div className="rounded-xl border border-[#EAE7E2] bg-[#FAF9F7] p-3">
      <p className="px-2 text-xs uppercase tracking-widest text-gray-500">Construction Ledger</p>
      <nav className="mt-2 space-y-1">
        <Link
          href="/accounts/construction-ledger"
          className={`block rounded-lg px-3 py-2 text-sm transition ${
            overviewActive
              ? "bg-[#2A6478] text-white"
              : "text-[#1A1A1A] hover:bg-white"
          }`}
        >
          All Projects
        </Link>
        {projects.map((project) => {
          const href = `/accounts/construction-ledger/${project.id}`;
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={project.id}
              href={href}
              className={`block rounded-lg py-2 pl-6 pr-3 text-sm transition ${
                isActive
                  ? "bg-[#2A6478] text-white"
                  : "text-[#1A1A1A] hover:bg-white"
              }`}
            >
              {project.project_name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
