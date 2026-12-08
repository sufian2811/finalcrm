import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import {
  buildOfficeTransactionPdf,
  buildOfficeTransactionPdfFilename,
} from "@/lib/accounts/office-transaction-pdf";
import { fetchOfficeTransactionById } from "@/lib/accounts/office-transactions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ transactionId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("accounts");
  const { transactionId } = await context.params;

  const transaction = await fetchOfficeTransactionById(transactionId);
  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  try {
    const pdfBuffer = await buildOfficeTransactionPdf(transaction);
    const filename = buildOfficeTransactionPdfFilename(transaction);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Office transaction PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate PDF." }, { status: 500 });
  }
}
