import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function AccountsLoading() {
  return <ConsoleContentSkeleton title="Loading accounts" kpis={4} rows={8} columns={7} />;
}
