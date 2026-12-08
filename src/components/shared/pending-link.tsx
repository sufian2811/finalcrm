"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Must render inside a <Link>: useLinkStatus reports the pending state of the
 * nearest enclosing link, which is how a click gets immediate feedback before
 * the route's loading screen takes over.
 */
function LinkSpinner({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current",
        className,
      )}
    />
  );
}

function LinkDimmer({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opacity-70" : undefined}>{children}</span>;
}

type PendingLinkProps = ComponentProps<typeof Link> & {
  children: ReactNode;
  spinnerClassName?: string;
};

/** A Link that shows a spinner next to its label while the navigation runs. */
export function PendingLink({ children, spinnerClassName, ...props }: PendingLinkProps) {
  return (
    <Link {...props}>
      <LinkDimmer>{children}</LinkDimmer>
      <LinkSpinner className={spinnerClassName} />
    </Link>
  );
}
