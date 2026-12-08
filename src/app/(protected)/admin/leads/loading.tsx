import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function AdminLeadsLoading() {
  return <ConsoleContentSkeleton title="Loading leads" kpis={4} rows={12} columns={8} />;
}
