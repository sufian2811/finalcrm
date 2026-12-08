import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import { labelize } from "@/lib/accounts/constants";
import type { AccountPdfConfig } from "@/lib/accounts/account-pdf-config";
import type { StatementRange } from "@/lib/accounts/account-pdf-config";
import type { AccountTransaction } from "@/lib/auth/types";
import {
  A4_LANDSCAPE,
  BORDER,
  BRAND_ORANGE,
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

type StatementTotals = {
  approvedIncome: number;
  approvedExpense: number;
  recordCount: number;
};

const TABLE_COLUMNS = [
  { label: "Date", width: 72 },
  { label: "Type", width: 52 },
  { label: "Account", width: 96 },
  { label: "Amount", width: 82 },
  { label: "Category", width: 78 },
  { label: "Status", width: 58 },
  { label: "Description", width: 220 },
] as const;

function computeStatementTotals(transactions: AccountTransaction[]): StatementTotals {
  const approvedIncome = transactions
    .filter((t) => t.transaction_type === "income" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const approvedExpense = transactions
    .filter((t) => t.transaction_type === "expense" && t.status === "approved")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return {
    approvedIncome,
    approvedExpense,
    recordCount: transactions.length,
  };
}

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
  page.drawRectangle({
    x: margin,
    y: y - 18,
    width: TABLE_COLUMNS.reduce((sum, column) => sum + column.width, 0),
    height: 18,
    color: TABLE_HEADER,
    borderColor: BORDER,
    borderWidth: 1,
  });

  for (const column of TABLE_COLUMNS) {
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

function drawTableRow(
  page: PDFPage,
  transaction: AccountTransaction,
  y: number,
  margin: number,
  font: PDFFont,
  stripe: boolean,
  formatAmount: (value: number) => string,
) {
  let x = margin;
  const rowWidth = TABLE_COLUMNS.reduce((sum, column) => sum + column.width, 0);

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
    formatPdfDate(transaction.reference_date),
    labelize(transaction.transaction_type),
    transaction.account_name || "—",
    formatAmount(Number(transaction.amount)),
    transaction.category ? labelize(transaction.category) : "—",
    labelize(transaction.status),
    transaction.description,
  ];

  values.forEach((value, index) => {
    const column = TABLE_COLUMNS[index];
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

function drawContinuedHeader(page: PDFPage, font: PDFFont, fontBold: PDFFont, subtitle: string) {
  const { height } = page.getSize();
  const margin = 48;
  page.drawText("Searock Real Estate", {
    x: margin,
    y: height - 40,
    size: 14,
    font: fontBold,
    color: TEXT_DARK,
  });
  page.drawText(`${subtitle} (continued)`, {
    x: margin,
    y: height - 56,
    size: 10,
    font,
    color: TEXT_MUTED,
  });
}

export async function buildAccountStatementPdf(
  transactions: AccountTransaction[],
  range: StatementRange,
  config: AccountPdfConfig,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);
  const totals = computeStatementTotals(transactions);
  const approvedBalance = totals.approvedIncome - totals.approvedExpense;

  let page = pdfDoc.addPage(A4_LANDSCAPE);
  const { width } = page.getSize();
  const margin = 48;
  const contentWidth = width - margin * 2;
  const tileWidth = (contentWidth - 36) / 4;

  let cursorY = drawBrandedHeader(page, config.statementPdfSubtitle, font, fontBold, logo);

  page.drawText("Statement Summary", {
    x: margin,
    y: cursorY,
    size: 16,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 22;
  page.drawText(`Period: ${range.label}`, {
    x: margin,
    y: cursorY,
    size: 10,
    font,
    color: TEXT_MUTED,
  });

  cursorY -= 14;
  page.drawText(`Date range: ${formatPdfDate(range.dateFrom)} to ${formatPdfDate(range.dateTo)}`, {
    x: margin,
    y: cursorY,
    size: 10,
    font,
    color: TEXT_MUTED,
  });

  cursorY -= 14;
  page.drawText(`Generated: ${formatPdfDateTime(new Date().toISOString())}`, {
    x: margin,
    y: cursorY,
    size: 10,
    font,
    color: TEXT_MUTED,
  });

  cursorY -= 28;
  drawSummaryTile(
    page,
    margin,
    cursorY,
    tileWidth,
    "Approved Income",
    config.formatAmount(totals.approvedIncome),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + tileWidth + 12,
    cursorY,
    tileWidth,
    "Approved Expense",
    config.formatAmount(totals.approvedExpense),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 2,
    cursorY,
    tileWidth,
    "Approved Balance",
    config.formatAmount(approvedBalance),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 3,
    cursorY,
    tileWidth,
    "Records",
    String(totals.recordCount),
    font,
    fontBold,
  );

  cursorY -= 78;
  page.drawText("Transaction Details", {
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
  transactions.forEach((transaction, index) => {
    if (cursorY < minY) {
      drawBrandedFooter(page, font);
      page = pdfDoc.addPage(A4_LANDSCAPE);
      cursorY = page.getSize().height - 72;
      drawContinuedHeader(page, font, fontBold, config.statementPdfSubtitle);
      cursorY -= 24;
      drawTableHeader(page, cursorY, margin, fontBold);
      cursorY -= 22;
    }

    drawTableRow(page, transaction, cursorY, margin, font, index % 2 === 0, config.formatAmount);
    cursorY -= 16;
  });

  if (transactions.length === 0) {
    page.drawText("No transactions found for this statement period and filters.", {
      x: margin,
      y: cursorY,
      size: 10,
      font,
      color: TEXT_MUTED,
    });
  }

  cursorY -= 12;
  page.drawText("Approved income and expense totals exclude pending and rejected records.", {
    x: margin,
    y: Math.max(minY, cursorY),
    size: 8,
    font,
    color: BRAND_ORANGE,
  });

  drawBrandedFooter(page, font);

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
