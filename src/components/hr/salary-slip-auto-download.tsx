"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function SalarySlipAutoDownload() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const slipId = searchParams.get("downloadSlipId");
  const startedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!slipId || startedRef.current === slipId) {
      return;
    }

    startedRef.current = slipId;

    const link = document.createElement("a");
    link.href = `/api/hr/salary-slips/${slipId}/pdf`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    const url = new URL(window.location.href);
    url.searchParams.delete("downloadSlipId");
    router.replace(`${url.pathname}${url.search}`);
  }, [slipId, router]);

  return null;
}
