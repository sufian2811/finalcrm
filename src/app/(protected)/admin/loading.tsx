import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function AdminLoading() {
  return <ConsoleContentSkeleton title="Loading admin console" kpis={4} rows={9} columns={7} />;
}
