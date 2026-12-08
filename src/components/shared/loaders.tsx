import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Brand-coloured spinner. `size` is a Tailwind size utility suffix. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-[#2A6478]/25 border-t-[#2A6478]",
        className,
      )}
    />
  );
}

export function InlineLoading({ label = "Loading..." }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-gray-500">
      <Spinner />
      {label}
    </p>
  );
}

function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border border-[#E0DDD9] bg-white p-4">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="mt-3 h-6 w-14" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 8, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[#EAE7E2]">
      <div className="flex gap-4 border-b border-[#EAE7E2] bg-[#FAF9F7] px-4 py-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-4 border-b border-[#F0EDE9] px-4 py-3 last:border-b-0">
          {Array.from({ length: columns }).map((_, columnIndex) => (
            <Skeleton
              key={columnIndex}
              className="h-3 flex-1"
              style={{ opacity: 1 - rowIndex * 0.07 }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Content-area placeholder for route groups whose layout already renders the
 * sidebar (admin, hr, manager, accounts). The sidebar stays on screen while
 * this stands in for the page.
 */
export function ConsoleContentSkeleton({
  title = "Loading",
  kpis = 4,
  rows = 8,
  columns = 6,
}: {
  title?: string;
  kpis?: number;
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="flex items-center gap-3">
        <Spinner className="size-5" />
        <div>
          <p className="text-sm font-medium text-[#1A1A1A]">{title}</p>
          <p className="text-xs text-gray-500">Fetching the latest data...</p>
        </div>
      </div>

      {kpis > 0 && <KpiRowSkeleton count={kpis} />}

      <div className="rounded-xl border border-[#E0DDD9] bg-white p-5">
        <Skeleton className="h-4 w-40" />
        <div className="mt-4">
          <TableSkeleton rows={rows} columns={columns} />
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page placeholder for the agent workspace, where each page renders its
 * own sidebar rather than inheriting one from a layout.
 */
export function ConsoleShellSkeleton({
  title = "Loading",
  kpis = 6,
  rows = 8,
  columns = 6,
}: {
  title?: string;
  kpis?: number;
  rows?: number;
  columns?: number;
}) {
  return (
    <main className="min-h-screen bg-[#F4F1ED] p-2 md:p-3" aria-busy="true">
      <div className="mx-auto grid w-full max-w-[98vw] grid-cols-1 gap-3 lg:grid-cols-[300px_1fr]">
        <aside className="hidden h-[calc(100vh-1.5rem)] rounded-2xl border border-[#E0DDD9] bg-white/70 p-5 md:p-6 lg:block">
          <Skeleton className="h-2.5 w-32" />
          <Skeleton className="mt-3 h-5 w-44" />
          <div className="mt-8 space-y-2.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-11 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="mt-8 h-16 w-full rounded-xl" />
        </aside>

        <section className="min-w-0 rounded-2xl border border-[#E0DDD9] bg-white/70 p-5 md:p-7">
          <ConsoleContentSkeleton title={title} kpis={kpis} rows={rows} columns={columns} />
        </section>
      </div>
    </main>
  );
}

/** Centred spinner for short, full-screen waits such as the auth pages. */
export function CenteredLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center" aria-busy="true">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="size-7" />
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
}
