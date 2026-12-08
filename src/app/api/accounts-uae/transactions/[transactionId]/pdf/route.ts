import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import {
  buildUaeTransactionPdf,
  buildUaeTransactionPdfFilename,
} from "@/lib/accounts/uae-transaction-pdf";
import { fetchUaeTransactionById } from "@/lib/accounts/uae-transactions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ transactionId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("accounts_uae");
  const { transactionId } = await context.params;

  const transaction = await fetchUaeTransactionById(transactionId);
  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  try {
    const pdfBuffer = await buildUaeTransactionPdf(transaction);
    const filename = buildUaeTransactionPdfFilename(transaction);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("UAE transaction PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate PDF." }, { status: 500 });
  }
}
