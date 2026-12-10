import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import { formatCurrency, labelize, ledgerTypeLabel } from "@/lib/accounts/constants";
import { formatConstructionLedgerReference } from "@/lib/accounts/construction-projects";
import type { ConstructionLedgerEntry, ConstructionProject } from "@/lib/auth/types";
import {
  drawInvoiceFooterBar,
  drawInvoiceLineTable,
  drawInvoiceMetaSection,
  drawInvoiceStyleHeader,
  drawInvoiceTotalsAndTerms,
} from "@/lib/accounts/invoice-pdf-layout";
import {
  A4_LANDSCAPE,
  A4_PORTRAIT,
  BORDER,
  PANEL,
  TABLE_HEADER,
  TEXT_DARK,
  TEXT_MUTED,
  createBrandedPdfFonts,
  drawBrandedFooter,
  drawBrandedHeader,
  embedBrandLogo,
  formatPdfDate,
  formatPdfDateTime,
  truncatePdfText,
} from "@/lib/accounts/uae-pdf-shared";
import { getProfileDisplayName } from "@/lib/auth/profile-lookup";

const LEDGER_COLUMNS = [
  { label: "Date", width: 68 },
  { label: "Ledger ID", width: 62 },
  { label: "Type", width: 52 },
  { label: "Category", width: 78 },
  { label: "Amount", width: 78 },
  { label: "Payment", width: 58 },
  { label: "Paid", width: 52 },
  { label: "Paid To / Vendor", width: 96 },
  { label: "Description", width: 180 },
] as const;

const LEDGER_FOOTER =
  "This document is generated from Searock Real Estate CRM for internal ledger record keeping.";

function drawSummaryTile(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
  font: PDFFont,
  fontBold: PDFFont,
) {
  page.drawRectangle({
    x,
    y: y - 54,
    width,
    height: 54,
    color: PANEL,
    borderColor: BORDER,
    borderWidth: 1,
  });

  page.drawText(label.toUpperCase(), {
    x: x + 12,
    y: y - 18,
    size: 8,
    font,
    color: TEXT_MUTED,
  });

  page.drawText(value, {
    x: x + 12,
    y: y - 38,
    size: 13,
    font: fontBold,
    color: TEXT_DARK,
  });
}

function drawTableHeader(page: PDFPage, y: number, margin: number, fontBold: PDFFont) {
  let x = margin;
  const tableWidth = LEDGER_COLUMNS.reduce((sum, column) => sum + column.width, 0);

  page.drawRectangle({
    x: margin,
    y: y - 18,
    width: tableWidth,
    height: 18,
    color: TABLE_HEADER,
    borderColor: BORDER,
    borderWidth: 1,
  });

  for (const column of LEDGER_COLUMNS) {
    page.drawText(column.label.toUpperCase(), {
      x: x + 4,
      y: y - 13,
      size: 8,
      font: fontBold,
      color: TEXT_MUTED,
    });
    x += column.width;
  }
}

function drawLedgerRow(
  page: PDFPage,
  entry: ConstructionLedgerEntry,
  y: number,
  margin: number,
  font: PDFFont,
  stripe: boolean,
) {
  let x = margin;
  const rowWidth = LEDGER_COLUMNS.reduce((sum, column) => sum + column.width, 0);

  if (stripe) {
    page.drawRectangle({
      x: margin,
      y: y - 16,
      width: rowWidth,
      height: 16,
      color: PANEL,
    });
  }

  const values = [
    formatPdfDate(entry.ledger_date),
    `CL-${String(entry.ledger_number).padStart(5, "0")}`,
    ledgerTypeLabel(entry.ledger_type),
    labelize(entry.category),
    formatCurrency(Number(entry.amount)),
    labelize(entry.payment_mode),
    labelize(entry.paid_status),
    entry.payee_name || entry.vendor_name || "—",
    entry.description || "—",
  ];

  values.forEach((value, index) => {
    const column = LEDGER_COLUMNS[index];
    page.drawText(truncatePdfText(value, column.width - 8, 8, font), {
      x: x + 4,
      y: y - 12,
      size: 8,
      font,
      color: TEXT_DARK,
    });
    x += column.width;
  });

  page.drawLine({
    start: { x: margin, y: y - 16 },
    end: { x: margin + rowWidth, y: y - 16 },
    thickness: 0.5,
    color: BORDER,
  });
}

export async function buildConstructionProjectLedgerPdf(
  project: ConstructionProject,
  entries: ConstructionLedgerEntry[],
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);

  const totalIncome = entries
    .filter((entry) => entry.ledger_type === "income")
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const totalExpense = entries
    .filter((entry) => entry.ledger_type === "expense")
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const netBalance = totalIncome - totalExpense;

  let page = pdfDoc.addPage(A4_LANDSCAPE);
  const { width } = page.getSize();
  const margin = 48;
  const contentWidth = width - margin * 2;
  const tileWidth = (contentWidth - 36) / 4;

  let cursorY = drawBrandedHeader(page, "Ledger • Project Report", font, fontBold, logo);

  page.drawText(project.project_name, {
    x: margin,
    y: cursorY,
    size: 18,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 22;
  page.drawText(
    project.site_location ? `Site: ${project.site_location}` : "Project ledger report",
    {
      x: margin,
      y: cursorY,
      size: 10,
      font,
      color: TEXT_MUTED,
    },
  );

  cursorY -= 14;
  page.drawText(`Generated: ${formatPdfDateTime(new Date().toISOString())}`, {
    x: margin,
    y: cursorY,
    size: 10,
    font,
    color: TEXT_MUTED,
  });

  cursorY -= 28;
  drawSummaryTile(page, margin, cursorY, tileWidth, "Payments to Employees", formatCurrency(totalIncome), font, fontBold);
  drawSummaryTile(
    page,
    margin + tileWidth + 12,
    cursorY,
    tileWidth,
    "Total Expense",
    formatCurrency(totalExpense),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 2,
    cursorY,
    tileWidth,
    "Net Balance",
    formatCurrency(netBalance),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 3,
    cursorY,
    tileWidth,
    "Entries",
    String(entries.length),
    font,
    fontBold,
  );

  cursorY -= 78;
  page.drawText("Ledger Entries", {
    x: margin,
    y: cursorY,
    size: 13,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 18;
  drawTableHeader(page, cursorY, margin, fontBold);
  cursorY -= 22;

  const minY = 72;
  entries.forEach((entry, index) => {
    if (cursorY < minY) {
      drawBrandedFooter(page, font, LEDGER_FOOTER);
      page = pdfDoc.addPage(A4_LANDSCAPE);
      cursorY = page.getSize().height - 72;
      page.drawText(`${project.project_name} (continued)`, {
        x: margin,
        y: cursorY,
        size: 12,
        font: fontBold,
        color: TEXT_DARK,
      });
      cursorY -= 24;
      drawTableHeader(page, cursorY, margin, fontBold);
      cursorY -= 22;
    }

    drawLedgerRow(page, entry, cursorY, margin, font, index % 2 === 0);
    cursorY -= 16;
  });

  if (entries.length === 0) {
    page.drawText("No ledger entries recorded for this project yet.", {
      x: margin,
      y: cursorY,
      size: 10,
      font,
      color: TEXT_MUTED,
    });
  }

  drawBrandedFooter(page, font, LEDGER_FOOTER);

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

export async function buildConstructionLedgerEntryPdf(
  project: ConstructionProject,
  entry: ConstructionLedgerEntry,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);

  const page = pdfDoc.addPage(A4_PORTRAIT);
  const margin = 48;
  const contentWidth = page.getSize().width - margin * 2;
  const ledgerRef = formatConstructionLedgerReference(entry.ledger_number);
  const amountFormatted = formatCurrency(Number(entry.amount));
  const createdBy = await getProfileDisplayName(entry.created_by);

  let cursorY = drawInvoiceStyleHeader(
    page,
    font,
    fontBold,
    logo,
    "Ledger • Entry Voucher",
  );

  cursorY = drawInvoiceMetaSection(
    page,
    {
      invoiceNo: ledgerRef,
      issueDate: formatPdfDate(entry.ledger_date),
      dueDate: formatPdfDate(entry.ledger_date),
      billToLines: [
        project.project_name,
        project.site_location || entry.site_location || "—",
        entry.vendor_name ? `Vendor: ${entry.vendor_name}` : "Internal Project",
        entry.contact_number ? `Contact: ${entry.contact_number}` : "",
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
        item: labelize(entry.category),
        description: entry.description || entry.sub_category || "—",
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

  const terms = [
    `Created by: ${createdBy}`,
    `Type: ${ledgerTypeLabel(entry.ledger_type)}${entry.payee_name ? ` • Paid to: ${entry.payee_name}` : ""} • Approval: ${labelize(entry.status)} • Paid: ${labelize(entry.paid_status)}`,
    `Payment: ${labelize(entry.payment_mode)}`,
    entry.reference_invoice_no ? `Reference / Bill No.: ${entry.reference_invoice_no}` : "",
    `Recorded: ${formatPdfDateTime(entry.created_at)}`,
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
