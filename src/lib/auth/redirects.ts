import type { AppRole } from "@/lib/auth/types";

export function getRoleHomePath(role: AppRole): string {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "agent":
      return "/dashboard";
    case "hr":
      return "/hr/dashboard";
    case "accounts":
      return "/accounts/dashboard";
    case "accounts_uae":
      return "/accounts-uae/dashboard";
    case "manager":
      return "/manager/dashboard";
    default:
      return "/dashboard";
  }
}
