import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function ManagerLoading() {
  return <ConsoleContentSkeleton title="Loading manager console" kpis={4} rows={8} columns={7} />;
}
