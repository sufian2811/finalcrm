import { cn } from "@/lib/utils";

/** Neutral placeholder block used by the route-level loading screens. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-[#E7E3DD]", className)}
      {...props}
    />
  );
}
