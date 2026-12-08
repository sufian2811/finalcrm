import { ConsoleShellSkeleton } from "@/components/shared/loaders";

export default function AgentLeadsLoading() {
  return <ConsoleShellSkeleton title="Loading your leads" kpis={6} rows={12} columns={8} />;
}
