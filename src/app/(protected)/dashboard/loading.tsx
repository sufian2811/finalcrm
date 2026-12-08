import { ConsoleShellSkeleton } from "@/components/shared/loaders";

export default function AgentWorkspaceLoading() {
  return <ConsoleShellSkeleton title="Loading your workspace" kpis={6} rows={9} columns={7} />;
}
