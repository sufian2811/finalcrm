import { ConsoleContentSkeleton } from "@/components/shared/loaders";

export default function HrLoading() {
  return <ConsoleContentSkeleton title="Loading HR console" kpis={4} rows={8} columns={6} />;
}
