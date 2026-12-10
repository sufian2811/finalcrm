import { todayIsoDate } from "@/lib/dates";
import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import {
  formatAmountForModule,
  formatCurrency,
  formatUaeCurrency,
  labelize,
  moduleLabel,
} from "@/lib/accounts/constants";
import type { AccountTransaction } from "@/lib/auth/types";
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

export type AllAccountsHistoryFilters = {
  status: string;
  type: string;
  dateFrom: string;
  dateTo: string;
  account: string;
  module: string;
};

type ModuleTotals = {
  approvedIncome: number;
  approvedExpense: number;
};

function computeModuleTotals(
  transactions: AccountTransaction[],
  module: "office" | "uae",
): ModuleTotals {
  const filtered = transactions.filter((t) => (t.accounts_module ?? "office") === module);
  return {
    approvedIncome: filtered
      .filter((t) => t.transaction_type === "income" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0),
    approvedExpense: filtered
      .filter((t) => t.transaction_type === "expense" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0),
  };
}

function buildFilterSummary(filters: AllAccountsHistoryFilters) {
  const parts: string[] = [];
  if (filters.status !== "all") parts.push(`Status: ${labelize(filters.status)}`);
  if (filters.type !== "all") parts.push(`Type: ${labelize(filters.type)}`);
  if (filters.module !== "all") parts.push(`Module: ${moduleLabel(filters.module)}`);
  if (filters.account) parts.push(`Account: ${filters.account}`);
  if (filters.dateFrom || filters.dateTo) {
    const from = filters.dateFrom ? formatPdfDate(filters.dateFrom) : "Any";
    const to = filters.dateTo ? formatPdfDate(filters.dateTo) : "Any";
    parts.push(`Dates: ${from} to ${to}`);
  }
  return parts.length > 0 ? parts.join(" • ") : "All records (no filters applied)";
}

function buildPdfFilename(filters: AllAccountsHistoryFilters) {
  const datePart = filters.dateFrom && filters.dateTo
    ? `${filters.dateFrom}-to-${filters.dateTo}`
    : todayIsoDate();
  const modulePart = filters.module !== "all" ? `-${filters.module}` : "";
  return `all-accounts-history${modulePart}-${datePart}.pdf`;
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

function getTableColumns(showModuleColumn: boolean) {
  if (showModuleColumn) {
    return [
      { label: "Date", width: 64 },
      { label: "Type", width: 46 },
      { label: "Account", width: 78 },
      { label: "Amount", width: 72 },
      { label: "Module", width: 56 },
      { label: "Created By", width: 56 },
      { label: "Status", width: 50 },
      { label: "Description", width: 154 },
    ] as const;
  }

  return [
    { label: "Date", width: 68 },
    { label: "Type", width: 48 },
    { label: "Account", width: 88 },
    { label: "Amount", width: 78 },
    { label: "Created By", width: 58 },
    { label: "Status", width: 54 },
    { label: "Description", width: 180 },
  ] as const;
}

function drawTableHeader(
  page: PDFPage,
  y: number,
  margin: number,
  fontBold: PDFFont,
  columns: ReturnType<typeof getTableColumns>,
) {
  let x = margin;
  const tableWidth = columns.reduce((sum, column) => sum + column.width, 0);

  page.drawRectangle({
    x: margin,
    y: y - 18,
    width: tableWidth,
    height: 18,
    color: TABLE_HEADER,
    borderColor: BORDER,
    borderWidth: 1,
  });

  for (const column of columns) {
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
  columns: ReturnType<typeof getTableColumns>,
  creatorLabels: Record<string, string>,
  showModuleColumn: boolean,
) {
  let x = margin;
  const rowWidth = columns.reduce((sum, column) => sum + column.width, 0);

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
    formatAmountForModule(transaction.accounts_module, Number(transaction.amount)),
    ...(showModuleColumn ? [moduleLabel(transaction.accounts_module ?? "office")] : []),
    profileDisplayLabel(creatorLabels, transaction.created_by),
    labelize(transaction.status),
    transaction.description,
  ];

  values.forEach((value, index) => {
    const column = columns[index];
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

export function buildAllAccountsHistoryPdfFilename(filters: AllAccountsHistoryFilters) {
  return buildPdfFilename(filters);
}

export async function buildAllAccountsHistoryPdf(
  transactions: AccountTransaction[],
  filters: AllAccountsHistoryFilters,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);
  const showModuleColumn = filters.module === "all";
  const columns = getTableColumns(showModuleColumn);

  const creatorIds = transactions.map((t) => t.created_by);
  const creatorLabels = await buildProfileDisplayMap(creatorIds);

  const officeTotals = computeModuleTotals(transactions, "office");
  const uaeTotals = computeModuleTotals(transactions, "uae");

  let page = pdfDoc.addPage(A4_LANDSCAPE);
  const { width } = page.getSize();
  const margin = 48;
  const contentWidth = width - margin * 2;

  let cursorY = drawBrandedHeader(page, "All Accounts • Transaction Report", font, fontBold, logo);

  page.drawText("Accounts History Export", {
    x: margin,
    y: cursorY,
    size: 16,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 22;
  page.drawText(buildFilterSummary(filters), {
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

  if (filters.module === "all") {
    const tileWidth = (contentWidth - 36) / 4;
    drawSummaryTile(page, margin, cursorY, tileWidth, "Records", String(transactions.length), font, fontBold);
    drawSummaryTile(
      page,
      margin + tileWidth + 12,
      cursorY,
      tileWidth,
      "Pak Approved Income",
      formatCurrency(officeTotals.approvedIncome),
      font,
      fontBold,
    );
    drawSummaryTile(
      page,
      margin + (tileWidth + 12) * 2,
      cursorY,
      tileWidth,
      "Pak Approved Expense",
      formatCurrency(officeTotals.approvedExpense),
      font,
      fontBold,
    );
    drawSummaryTile(
      page,
      margin + (tileWidth + 12) * 3,
      cursorY,
      tileWidth,
      "UAE Approved Net",
      formatUaeCurrency(uaeTotals.approvedIncome - uaeTotals.approvedExpense),
      font,
      fontBold,
    );
  } else if (filters.module === "uae") {
    const tileWidth = (contentWidth - 24) / 3;
    const net = uaeTotals.approvedIncome - uaeTotals.approvedExpense;
    drawSummaryTile(page, margin, cursorY, tileWidth, "Records", String(transactions.length), font, fontBold);
    drawSummaryTile(
      page,
      margin + tileWidth + 12,
      cursorY,
      tileWidth,
      "Approved Income",
      formatUaeCurrency(uaeTotals.approvedIncome),
      font,
      fontBold,
    );
    drawSummaryTile(
      page,
      margin + (tileWidth + 12) * 2,
      cursorY,
      tileWidth,
      "Approved Balance",
      formatUaeCurrency(net),
      font,
      fontBold,
    );
  } else {
    const tileWidth = (contentWidth - 24) / 3;
    const net = officeTotals.approvedIncome - officeTotals.approvedExpense;
    drawSummaryTile(page, margin, cursorY, tileWidth, "Records", String(transactions.length), font, fontBold);
    drawSummaryTile(
      page,
      margin + tileWidth + 12,
      cursorY,
      tileWidth,
      "Approved Income",
      formatCurrency(officeTotals.approvedIncome),
      font,
      fontBold,
    );
    drawSummaryTile(
      page,
      margin + (tileWidth + 12) * 2,
      cursorY,
      tileWidth,
      "Approved Balance",
      formatCurrency(net),
      font,
      fontBold,
    );
  }

  cursorY -= 78;
  page.drawText("Transaction Details", {
    x: margin,
    y: cursorY,
    size: 13,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 18;
  drawTableHeader(page, cursorY, margin, fontBold, columns);
  cursorY -= 22;

  const minY = 72;
  transactions.forEach((transaction, index) => {
    if (cursorY < minY) {
      drawBrandedFooter(page, font);
      page = pdfDoc.addPage(A4_LANDSCAPE);
      cursorY = page.getSize().height - 72;
      page.drawText("All Accounts • Transaction Report (continued)", {
        x: margin,
        y: cursorY,
        size: 12,
        font: fontBold,
        color: TEXT_DARK,
      });
      cursorY -= 24;
      drawTableHeader(page, cursorY, margin, fontBold, columns);
      cursorY -= 22;
    }

    drawTableRow(
      page,
      transaction,
      cursorY,
      margin,
      font,
      index % 2 === 0,
      columns,
      creatorLabels,
      showModuleColumn,
    );
    cursorY -= 16;
  });

  if (transactions.length === 0) {
    page.drawText("No transactions found for the selected filters.", {
      x: margin,
      y: cursorY,
      size: 10,
      font,
      color: TEXT_MUTED,
    });
  }

  cursorY -= 12;
  page.drawText(
    filters.module === "all"
      ? "Approved totals are shown per currency. PKR totals are for Account Pak; AED net is for Accounts UAE."
      : "Approved income and expense totals exclude pending and rejected records.",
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
