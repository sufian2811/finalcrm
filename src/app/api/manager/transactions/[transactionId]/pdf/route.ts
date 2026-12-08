import { NextResponse } from "next/server";
import { requireActiveStaffRole } from "@/lib/auth/guards";
import { buildAccountTransactionPdfFilename } from "@/lib/accounts/account-pdf-config";
import { buildAccountTransactionPdf } from "@/lib/accounts/account-transaction-pdf";
import { fetchAccountTransactionById } from "@/lib/manager/module-accounts-data";
import { getManagerModuleConfig } from "@/lib/manager/module-accounts-config";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ transactionId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await requireActiveStaffRole("manager");
  const { transactionId } = await context.params;

  const transaction = await fetchAccountTransactionById(transactionId);
  if (!transaction) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  const config = getManagerModuleConfig(transaction.accounts_module);
  if (!config) {
    return NextResponse.json({ error: "Unsupported transaction module." }, { status: 400 });
  }

  try {
    const pdfBuffer = await buildAccountTransactionPdf(transaction, config);
    const filename = buildAccountTransactionPdfFilename(transaction, config);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Manager transaction PDF generation failed:", error);
    return NextResponse.json({ error: "Unable to generate PDF." }, { status: 500 });
  }
}
