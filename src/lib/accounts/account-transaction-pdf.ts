import { PDFDocument } from "pdf-lib";
import { labelize } from "@/lib/accounts/constants";
import type { AccountPdfConfig } from "@/lib/accounts/account-pdf-config";
import type { AccountTransaction } from "@/lib/auth/types";
import {
  drawInvoiceFooterBar,
  drawInvoiceLineTable,
  drawInvoiceMetaSection,
  drawInvoiceStyleHeader,
  drawInvoiceTotalsAndTerms,
} from "@/lib/accounts/invoice-pdf-layout";
import {
  A4_PORTRAIT,
  createBrandedPdfFonts,
  embedBrandLogo,
  formatPdfDate,
  formatPdfDateTime,
} from "@/lib/accounts/uae-pdf-shared";
import { getProfileDisplayName } from "@/lib/auth/profile-lookup";

function shortReference(id: string) {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

function buildDetailRows(transaction: AccountTransaction): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    ["Transaction Date", formatPdfDate(transaction.reference_date)],
    ["Account", transaction.account_name || "—"],
    ["Category", transaction.category ? labelize(transaction.category) : "—"],
    ["Description", transaction.description],
    ["Submitted On", formatPdfDateTime(transaction.created_at)],
  ];

  if (transaction.accounts_module === "uae" || transaction.accounts_module === "office") {
    rows.splice(2, 0, [
      "Payment Mode",
      transaction.payment_mode ? labelize(transaction.payment_mode) : "—",
    ]);
    rows.splice(5, 0, ["Vendor / Payee", transaction.vendor_name || "—"]);
    rows.splice(6, 0, ["Invoice / Reference No.", transaction.reference_no || "—"]);
    rows.splice(7, 0, ["Notes", transaction.notes || "—"]);
    rows.splice(8, 0, ["Supporting Document", transaction.document_name || "—"]);
  }

  return rows;
}

export async function buildAccountTransactionPdf(
  transaction: AccountTransaction,
  config: AccountPdfConfig,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);

  const page = pdfDoc.addPage(A4_PORTRAIT);
  const margin = 48;
  const contentWidth = page.getSize().width - margin * 2;
  const amountFormatted = config.formatAmount(Number(transaction.amount));
  const reference = shortReference(transaction.id);
  const createdBy = await getProfileDisplayName(transaction.created_by);

  let cursorY = drawInvoiceStyleHeader(page, font, fontBold, logo, config.pdfHeaderSubtitle);

  cursorY = drawInvoiceMetaSection(
    page,
    {
      invoiceNo: reference,
      issueDate: formatPdfDate(transaction.reference_date),
      dueDate: formatPdfDate(transaction.reference_date),
      billToLines: [
        transaction.account_name || "Account Transaction",
        transaction.vendor_name ? `Vendor: ${transaction.vendor_name}` : "",
        transaction.reference_no ? `Ref: ${transaction.reference_no}` : "",
      ].filter(Boolean),
    },
    cursorY,
    margin,
    contentWidth,
    font,
    fontBold,
  );

  cursorY = drawInvoiceLineTable(
    page,
    [
      {
        item: transaction.category ? labelize(transaction.category) : labelize(transaction.transaction_type),
        description: transaction.description,
        quantity: "1",
        rate: amountFormatted,
        amount: amountFormatted,
      },
    ],
    cursorY,
    margin,
    font,
    fontBold,
  );

  const detailRows = buildDetailRows(transaction);
  const terms = [
    `Created by: ${createdBy}`,
    `Type: ${labelize(transaction.transaction_type)} • Status: ${labelize(transaction.status)}`,
    ...detailRows.slice(1).map(([label, value]) => `${label}: ${value}`),
    transaction.approval_note ? `Manager Note: ${transaction.approval_note}` : "",
    `Generated: ${formatPdfDateTime(new Date().toISOString())}`,
  ].filter(Boolean);

  drawInvoiceTotalsAndTerms(
    page,
    terms,
    { subtotal: amountFormatted, total: amountFormatted },
    cursorY,
    margin,
    contentWidth,
    font,
    fontBold,
  );

  drawInvoiceFooterBar(page, font);

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
