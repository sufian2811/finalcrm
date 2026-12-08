import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function AdminReportsLoading() {
  return <ConsoleContentSkeleton title="Building reports" kpis={4} rows={7} columns={5} />;
}
