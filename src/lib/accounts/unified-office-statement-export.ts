import { todayIsoDate } from "@/lib/dates";
import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import type { StatementRange } from "@/lib/accounts/account-pdf-config";
import { formatCurrency, labelize } from "@/lib/accounts/constants";
import {
  summarizeUnifiedOfficeTransactions,
  type UnifiedOfficeTransaction,
} from "@/lib/accounts/unified-office-transactions";
import { buildProfileDisplayMap, profileDisplayLabel } from "@/lib/auth/profile-lookup";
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

const TABLE_COLUMNS = [
  { label: "Date", width: 58 },
  { label: "Source", width: 52 },
  { label: "Type", width: 44 },
  { label: "Account", width: 72 },
  { label: "Amount", width: 68 },
  { label: "Created By", width: 52 },
  { label: "Status", width: 46 },
  { label: "Description", width: 130 },
] as const;

function escapeCsv(value: string | number | null | undefined) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatRangeLine(range: StatementRange) {
  if (!range.dateFrom && !range.dateTo) {
    return "Date range: All dates";
  }
  if (range.dateFrom && range.dateTo) {
    return `Date range: ${formatPdfDate(range.dateFrom)} to ${formatPdfDate(range.dateTo)}`;
  }
  if (range.dateFrom) {
    return `Date range: From ${formatPdfDate(range.dateFrom)}`;
  }
  return `Date range: Until ${formatPdfDate(range.dateTo)}`;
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

  page.drawText(truncatePdfText(value, width - 24, 13, fontBold), {
    x: x + 12,
    y: y - 38,
    size: 13,
    font: fontBold,
    color: TEXT_DARK,
  });
}

function drawTableHeader(page: PDFPage, y: number, margin: number, fontBold: PDFFont) {
  let x = margin;
  const tableWidth = TABLE_COLUMNS.reduce((sum, column) => sum + column.width, 0);

  page.drawRectangle({
    x: margin,
    y: y - 18,
    width: tableWidth,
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
  row: UnifiedOfficeTransaction,
  y: number,
  margin: number,
  font: PDFFont,
  stripe: boolean,
  creatorLabels: Record<string, string>,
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
    formatPdfDate(row.referenceDate),
    row.sourceLabel,
    labelize(row.transactionType),
    row.accountName || "—",
    formatCurrency(row.amount),
    profileDisplayLabel(creatorLabels, row.createdBy),
    labelize(row.status),
    row.description,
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

export function buildUnifiedOfficeStatementFilename(range: StatementRange, format: "pdf" | "csv") {
  const extension = format === "pdf" ? "pdf" : "csv";
  if (range.dateFrom && range.dateTo) {
    return `pak-accounts-statement-${range.dateFrom}-to-${range.dateTo}.${extension}`;
  }
  const stamp = todayIsoDate();
  return `pak-accounts-statement-${stamp}.${extension}`;
}

export function buildUnifiedOfficeStatementCsv(
  rows: UnifiedOfficeTransaction[],
  range: StatementRange,
  creatorLabels: Record<string, string>,
) {
  const summary = summarizeUnifiedOfficeTransactions(rows);

  const lines = [
    "Account Pak Statement",
    `Period,${escapeCsv(range.label)}`,
    `Date From,${range.dateFrom || "All"}`,
    `Date To,${range.dateTo || "All"}`,
    `Generated At,${new Date().toISOString()}`,
    "",
    "Date,Source,Type,Account,Amount (PKR),Category,Created By,Vendor,Reference No,Description,Status,Payment Mode,Submitted At",
    ...rows.map((row) =>
      [
        row.referenceDate,
        row.sourceLabel,
        row.transactionType,
        row.accountName,
        row.amount.toFixed(0),
        row.category,
        profileDisplayLabel(creatorLabels, row.createdBy),
        row.vendorName,
        row.referenceNo,
        row.description,
        row.status,
        row.paymentMode,
        row.createdAt,
      ]
        .map(escapeCsv)
        .join(","),
    ),
    "",
    `Approved Income (PKR),${summary.approvedIncome.toFixed(0)}`,
    `Approved Expense (PKR),${summary.approvedExpense.toFixed(0)}`,
    `Approved Net Balance (PKR),${(summary.approvedIncome - summary.approvedExpense).toFixed(0)}`,
    `Record Count,${summary.recordCount}`,
  ];

  return lines.join("\n");
}

export async function buildUnifiedOfficeStatementPdf(
  rows: UnifiedOfficeTransaction[],
  range: StatementRange,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);
  const summary = summarizeUnifiedOfficeTransactions(rows);
  const creatorLabels = await buildProfileDisplayMap(rows.map((row) => row.createdBy ?? ""));

  let page = pdfDoc.addPage(A4_LANDSCAPE);
  const { width } = page.getSize();
  const margin = 48;
  const contentWidth = width - margin * 2;
  const tileWidth = (contentWidth - 36) / 4;
  const approvedBalance = summary.approvedIncome - summary.approvedExpense;

  let cursorY = drawBrandedHeader(
    page,
    "Account Pak • All Transactions Statement",
    font,
    fontBold,
    logo,
  );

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
  page.drawText(formatRangeLine(range), {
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
    formatCurrency(summary.approvedIncome),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + tileWidth + 12,
    cursorY,
    tileWidth,
    "Approved Expense",
    formatCurrency(summary.approvedExpense),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 2,
    cursorY,
    tileWidth,
    "Approved Balance",
    formatCurrency(approvedBalance),
    font,
    fontBold,
  );
  drawSummaryTile(
    page,
    margin + (tileWidth + 12) * 3,
    cursorY,
    tileWidth,
    "Records",
    String(summary.recordCount),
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
  rows.forEach((row, index) => {
    if (cursorY < minY) {
      drawBrandedFooter(page, font);
      page = pdfDoc.addPage(A4_LANDSCAPE);
      cursorY = page.getSize().height - 72;
      page.drawText("Account Pak • All Transactions Statement (continued)", {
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

    drawTableRow(page, row, cursorY, margin, font, index % 2 === 0, creatorLabels);
    cursorY -= 16;
  });

  if (rows.length === 0) {
    page.drawText("No records found for this statement period and filters.", {
      x: margin,
      y: cursorY,
      size: 10,
      font,
      color: TEXT_MUTED,
    });
  }

  cursorY -= 12;
  page.drawText(
    "Includes manual transactions, Pakistani employee salaries, and ledger entries. Approved totals exclude pending and rejected records.",
    {
      x: margin,
      y: Math.max(minY, cursorY),
      size: 8,
      font,
      color: BRAND_ORANGE,
    },
  );

  drawBrandedFooter(page, font);

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
