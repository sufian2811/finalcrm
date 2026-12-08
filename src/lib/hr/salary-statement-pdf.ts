import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  A4_LANDSCAPE,
  BORDER,
  PANEL,
  TABLE_HEADER,
  TEXT_DARK,
  TEXT_MUTED,
  truncatePdfText,
} from "@/lib/accounts/uae-pdf-shared";
import type { HrEmployee, HrEmployeeRegion, HrSalarySlip } from "@/lib/auth/types";
import {
  buildSlipSummaryRow,
  companyForSalarySlipRegion,
  currencyCodeForRegion,
  formatSlipAmount,
  regionStatementTitle,
  summarizeSlipRows,
  type SalarySlipSummaryRow,
} from "@/lib/hr/salary-slip-calculations";

const NAVY = rgb(28 / 255, 69 / 255, 135 / 255);
const WHITE = rgb(1, 1, 1);

type StatementColumn = { label: string; width: number; align?: "left" | "right" };

const EMPLOYEE_COLUMNS: StatementColumn[] = [
  { label: "Pay Period", width: 84 },
  { label: "Basic", width: 64, align: "right" },
  { label: "Allow.", width: 58, align: "right" },
  { label: "Bonus", width: 58, align: "right" },
  { label: "Gross", width: 64, align: "right" },
  { label: "Inc. Tax", width: 58, align: "right" },
  { label: "Other Ded.", width: 64, align: "right" },
  { label: "Net Pay", width: 72, align: "right" },
];

const REGION_COLUMNS: StatementColumn[] = [
  { label: "Employee", width: 108 },
  { label: "Emp No", width: 52 },
  { label: "Pay Period", width: 80 },
  { label: "Basic", width: 56, align: "right" },
  { label: "Allow.", width: 52, align: "right" },
  { label: "Bonus", width: 52, align: "right" },
  { label: "Gross", width: 56, align: "right" },
  { label: "Deductions", width: 64, align: "right" },
  { label: "Net Pay", width: 64, align: "right" },
];

function tableWidth(columns: StatementColumn[]) {
  return columns.reduce((sum, column) => sum + column.width, 0);
}

function drawStatementHeader(
  page: PDFPage,
  title: string,
  subtitle: string,
  font: PDFFont,
  fontBold: PDFFont,
  margin: number,
) {
  const { width, height } = page.getSize();
  const contentWidth = width - margin * 2;

  page.drawRectangle({
    x: 0,
    y: height - 72,
    width,
    height: 72,
    color: NAVY,
  });

  page.drawText(title, {
    x: margin,
    y: height - 34,
    size: 18,
    font: fontBold,
    color: WHITE,
  });

  page.drawText(subtitle, {
    x: margin,
    y: height - 52,
    size: 10,
    font,
    color: WHITE,
  });

  return height - 92;
}

function drawSummaryTiles(
  page: PDFPage,
  margin: number,
  y: number,
  contentWidth: number,
  currency: string,
  totals: ReturnType<typeof summarizeSlipRows>,
  font: PDFFont,
  fontBold: PDFFont,
) {
  const tileWidth = (contentWidth - 24) / 4;
  const tiles = [
    { label: "Records", value: String(totals.count) },
    { label: "Total Gross", value: `${formatSlipAmount(totals.grossSalary)} ${currency}` },
    { label: "Total Deductions", value: `${formatSlipAmount(totals.totalDeductions)} ${currency}` },
    { label: "Total Net Pay", value: `${formatSlipAmount(totals.netPay)} ${currency}` },
  ];

  tiles.forEach((tile, index) => {
    const x = margin + index * (tileWidth + 8);
    page.drawRectangle({
      x,
      y: y - 48,
      width: tileWidth,
      height: 48,
      color: PANEL,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawText(tile.label.toUpperCase(), {
      x: x + 10,
      y: y - 16,
      size: 7.5,
      font,
      color: TEXT_MUTED,
    });
    page.drawText(tile.value, {
      x: x + 10,
      y: y - 34,
      size: 11,
      font: fontBold,
      color: TEXT_DARK,
    });
  });

  return y - 64;
}

function drawTableHeader(
  page: PDFPage,
  columns: StatementColumn[],
  margin: number,
  y: number,
  fontBold: PDFFont,
) {
  let x = margin;
  page.drawRectangle({
    x: margin,
    y: y - 18,
    width: tableWidth(columns),
    height: 18,
    color: TABLE_HEADER,
    borderColor: BORDER,
    borderWidth: 1,
  });

  for (const column of columns) {
    page.drawText(column.label.toUpperCase(), {
      x: x + 6,
      y: y - 13,
      size: 7.5,
      font: fontBold,
      color: TEXT_DARK,
    });
    x += column.width;
  }

  return y - 18;
}

function drawEmployeeRow(
  page: PDFPage,
  row: SalarySlipSummaryRow,
  columns: StatementColumn[],
  margin: number,
  y: number,
  font: PDFFont,
  fontBold: PDFFont,
  bold = false,
) {
  const values = [
    row.payPeriodLabel,
    formatSlipAmount(row.amounts.basicSalary),
    formatSlipAmount(row.amounts.allowances),
    formatSlipAmount(row.amounts.otherBonus),
    formatSlipAmount(row.amounts.grossSalary),
    formatSlipAmount(row.amounts.incomeTax),
    formatSlipAmount(row.amounts.otherDeduction),
    formatSlipAmount(row.amounts.netPay),
  ];

  let x = margin;
  page.drawRectangle({
    x: margin,
    y: y - 16,
    width: tableWidth(columns),
    height: 16,
    borderColor: BORDER,
    borderWidth: 0.5,
  });

  columns.forEach((column, index) => {
    const value = values[index] ?? "—";
    const activeFont = bold ? fontBold : font;
    const text =
      column.align === "right"
        ? value
        : truncatePdfText(value, column.width - 12, 8, activeFont);
    const textWidth = activeFont.widthOfTextAtSize(text, 8);
    page.drawText(text, {
      x: column.align === "right" ? x + column.width - textWidth - 6 : x + 6,
      y: y - 12,
      size: 8,
      font: activeFont,
      color: TEXT_DARK,
    });
    x += column.width;
  });

  return y - 16;
}

function drawRegionRow(
  page: PDFPage,
  row: SalarySlipSummaryRow,
  columns: StatementColumn[],
  margin: number,
  y: number,
  font: PDFFont,
  fontBold: PDFFont,
  bold = false,
) {
  const values = [
    row.employeeName,
    row.employeeNo,
    row.payPeriodLabel,
    formatSlipAmount(row.amounts.basicSalary),
    formatSlipAmount(row.amounts.allowances),
    formatSlipAmount(row.amounts.otherBonus),
    formatSlipAmount(row.amounts.grossSalary),
    formatSlipAmount(row.amounts.totalDeductions),
    formatSlipAmount(row.amounts.netPay),
  ];

  let x = margin;
  page.drawRectangle({
    x: margin,
    y: y - 16,
    width: tableWidth(columns),
    height: 16,
    borderColor: BORDER,
    borderWidth: 0.5,
  });

  columns.forEach((column, index) => {
    const value = values[index] ?? "—";
    const activeFont = bold ? fontBold : font;
    const text =
      column.align === "right"
        ? value
        : truncatePdfText(value, column.width - 12, 8, activeFont);
    const textWidth = activeFont.widthOfTextAtSize(text, 8);
    page.drawText(text, {
      x: column.align === "right" ? x + column.width - textWidth - 6 : x + 6,
      y: y - 12,
      size: 8,
      font: activeFont,
      color: TEXT_DARK,
    });
    x += column.width;
  });

  return y - 16;
}

async function buildStatementPdf({
  title,
  subtitle,
  region,
  rows,
  mode,
}: {
  title: string;
  subtitle: string;
  region: HrEmployeeRegion | null | undefined;
  rows: SalarySlipSummaryRow[];
  mode: "employee" | "region";
}) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const columns = mode === "employee" ? EMPLOYEE_COLUMNS : REGION_COLUMNS;
  const currency = currencyCodeForRegion(region);
  const margin = 36;
  const minY = 48;

  let page = pdfDoc.addPage(A4_LANDSCAPE);
  let cursorY = drawStatementHeader(page, title, subtitle, font, fontBold, margin);
  const { width } = page.getSize();
  const contentWidth = width - margin * 2;
  const totals = summarizeSlipRows(rows);

  cursorY = drawSummaryTiles(page, margin, cursorY, contentWidth, currency, totals, font, fontBold);
  cursorY = drawTableHeader(page, columns, margin, cursorY, fontBold);

  for (const row of rows) {
    if (cursorY - 20 < minY) {
      page = pdfDoc.addPage(A4_LANDSCAPE);
      cursorY = drawStatementHeader(page, title, `${subtitle} (continued)`, font, fontBold, margin);
      cursorY = drawTableHeader(page, columns, margin, cursorY, fontBold);
    }

    cursorY =
      mode === "employee"
        ? drawEmployeeRow(page, row, columns, margin, cursorY, font, fontBold)
        : drawRegionRow(page, row, columns, margin, cursorY, font, fontBold);
  }

  if (cursorY - 20 < minY) {
    page = pdfDoc.addPage(A4_LANDSCAPE);
    cursorY = drawStatementHeader(page, title, `${subtitle} (continued)`, font, fontBold, margin);
  }

  const totalsRow: SalarySlipSummaryRow = {
    slipId: "totals",
    payPeriodMonth: "",
    payPeriodLabel: "TOTAL",
    employeeName: "TOTAL",
    employeeNo: "—",
    amounts: {
      basicSalary: totals.basicSalary,
      allowances: totals.allowances,
      otherBonus: totals.otherBonus,
      otherBonusLabel: "",
      grossSalary: totals.grossSalary,
      incomeTax: 0,
      otherDeduction: 0,
      otherDeductionLabel: "",
      totalDeductions: totals.totalDeductions,
      netPay: totals.netPay,
    },
  };

  if (mode === "employee") {
    drawEmployeeRow(page, totalsRow, columns, margin, cursorY, font, fontBold, true);
  } else {
    drawRegionRow(page, totalsRow, columns, margin, cursorY, font, fontBold, true);
  }

  page.drawText(`Generated via Searock Real Estate CRM • ${new Date().toLocaleString()}`, {
    x: margin,
    y: 24,
    size: 7.5,
    font,
    color: TEXT_MUTED,
  });

  return Buffer.from(await pdfDoc.save());
}

export async function buildEmployeeSalaryStatementPdf(
  employee: HrEmployee,
  slips: HrSalarySlip[],
) {
  const rows = slips
    .map((slip) => buildSlipSummaryRow(employee, slip))
    .sort((a, b) => b.payPeriodMonth.localeCompare(a.payPeriodMonth));

  const company = companyForSalarySlipRegion(employee.employee_region);

  return buildStatementPdf({
    title: "Employee Salary Statement",
    subtitle: `${company.name} • ${employee.full_name}`,
    region: employee.employee_region,
    rows,
    mode: "employee",
  });
}

export async function buildRegionSalaryStatementPdf(
  region: HrEmployeeRegion,
  entries: Array<{ employee: HrEmployee; slips: HrSalarySlip[] }>,
) {
  const rows = entries
    .flatMap(({ employee, slips }) => slips.map((slip) => buildSlipSummaryRow(employee, slip)))
    .sort((a, b) => {
      const nameCompare = a.employeeName.localeCompare(b.employeeName);
      if (nameCompare !== 0) return nameCompare;
      return b.payPeriodMonth.localeCompare(a.payPeriodMonth);
    });

  const company = companyForSalarySlipRegion(region);

  return buildStatementPdf({
    title: regionStatementTitle(region),
    subtitle: `${company.name} • All employees`,
    region,
    rows,
    mode: "region",
  });
}

export function buildEmployeeSalaryStatementFilename(employee: HrEmployee) {
  const slug = employee.full_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `salary-statement-${slug}.pdf`;
}

export function buildRegionSalaryStatementFilename(region: HrEmployeeRegion) {
  return `salary-statement-${region}.pdf`;
}
