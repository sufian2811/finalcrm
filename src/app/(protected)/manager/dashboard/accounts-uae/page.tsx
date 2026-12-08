import { ManagerModuleAccountsDashboard } from "@/components/manager/manager-module-accounts-dashboard";

type ManagerAccountsUaePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagerAccountsUaePage({ searchParams }: ManagerAccountsUaePageProps) {
  const params = await searchParams;
  return ManagerModuleAccountsDashboard({ moduleKey: "uae", searchParams: params });
}
