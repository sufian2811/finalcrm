import { ManagerModuleAccountsDashboard } from "@/components/manager/manager-module-accounts-dashboard";

type ManagerAccountsPakPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagerAccountsPakPage({ searchParams }: ManagerAccountsPakPageProps) {
  const params = await searchParams;
  return ManagerModuleAccountsDashboard({ moduleKey: "office", searchParams: params });
}
