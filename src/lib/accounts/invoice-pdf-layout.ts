import type { PDFImage, PDFFont, PDFPage } from "pdf-lib";
import { COMPANY_NAME } from "@/lib/brand/constants";
import {
  BORDER,
  BRAND_HIGHLIGHT,
  BRAND_PRIMARY,
  ROW_STRIPE,
  TEXT_DARK,
  TEXT_MUTED,
  WHITE,
  truncatePdfText,
} from "@/lib/accounts/uae-pdf-shared";

export type InvoiceLineItem = {
  item: string;
  description: string;
  quantity: string;
  rate: string;
  amount: string;
};

export type InvoiceMeta = {
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  billToLines: string[];
};

export type InvoiceTotals = {
  subtotal: string;
  discount?: string;
  taxRate?: string;
  tax?: string;
  total: string;
};

export function drawInvoiceStyleHeader(
  page: PDFPage,
  font: PDFFont,
  fontBold: PDFFont,
  logo: PDFImage | null,
  subtitle?: string,
): number {
  const { width, height } = page.getSize();
  const margin = 48;
  const headerHeight = 100;
  const topY = height - headerHeight;

  page.drawRectangle({
    x: 0,
    y: topY,
    width,
    height: headerHeight,
    color: BRAND_PRIMARY,
  });

  let titleX = margin;

  if (logo) {
    const logoHeight = 48;
    const scale = logoHeight / logo.height;
    const logoWidth = logo.width * scale;
    page.drawImage(logo, {
      x: margin,
      y: topY + 26,
      width: logoWidth,
      height: logoHeight,
    });
    titleX = margin + logoWidth + 28;
  }

  page.drawText("INVOICE", {
    x: titleX,
    y: topY + 48,
    size: 26,
    font: fontBold,
    color: WHITE,
  });

  if (subtitle) {
    page.drawText(subtitle, {
      x: titleX,
      y: topY + 30,
      size: 9,
      font,
      color: WHITE,
    });
  }

  const companyLines = [COMPANY_NAME, "Construction & Real Estate", "Pakistan"];
  let rightY = height - 34;
  for (const line of companyLines) {
    const textWidth = font.widthOfTextAtSize(line, 10);
    page.drawText(line, {
      x: width - margin - textWidth,
      y: rightY,
      size: 10,
      font: line === COMPANY_NAME ? fontBold : font,
      color: WHITE,
    });
    rightY -= 14;
  }

  return topY - 28;
}

export function drawInvoiceMetaSection(
  page: PDFPage,
  meta: InvoiceMeta,
  startY: number,
  margin: number,
  contentWidth: number,
  font: PDFFont,
  fontBold: PDFFont,
): number {
  const { width } = page.getSize();
  const leftX = margin;
  const rightX = width - margin;

  const leftRows: Array<[string, string]> = [
    ["Invoice No.", meta.invoiceNo],
    ["Date of Issue", meta.issueDate],
    ["Due Date", meta.dueDate],
  ];

  let leftY = startY;
  for (const [label, value] of leftRows) {
    page.drawText(label, {
      x: leftX,
      y: leftY,
      size: 10,
      font: fontBold,
      color: TEXT_DARK,
    });
    page.drawText(value, {
      x: leftX + 92,
      y: leftY,
      size: 10,
      font,
      color: TEXT_DARK,
    });
    leftY -= 18;
  }

  page.drawText("Bill To", {
    x: rightX - 180,
    y: startY,
    size: 10,
    font: fontBold,
    color: TEXT_DARK,
  });

  let billY = startY - 16;
  for (const line of meta.billToLines) {
    page.drawText(line, {
      x: rightX - 180,
      y: billY,
      size: 10,
      font,
      color: TEXT_DARK,
    });
    billY -= 14;
  }

  return Math.min(leftY, billY) - 20;
}

const LINE_COLUMNS = [
  { label: "Item", width: 90 },
  { label: "Description", width: 180 },
  { label: "Qty", width: 48 },
  { label: "Rate", width: 72 },
  { label: "Amount", width: 85 },
] as const;

export function drawInvoiceLineTable(
  page: PDFPage,
  items: InvoiceLineItem[],
  startY: number,
  margin: number,
  font: PDFFont,
  fontBold: PDFFont,
): number {
  const tableWidth = LINE_COLUMNS.reduce((sum, column) => sum + column.width, 0);
  let y = startY;

  page.drawLine({
    start: { x: margin, y },
    end: { x: margin + tableWidth, y },
    thickness: 1,
    color: BORDER,
  });

  y -= 16;
  let x = margin;
  for (const column of LINE_COLUMNS) {
    page.drawText(column.label, {
      x: x + 4,
      y,
      size: 9,
      font: fontBold,
      color: TEXT_DARK,
    });
    x += column.width;
  }

  y -= 6;
  page.drawLine({
    start: { x: margin, y },
    end: { x: margin + tableWidth, y },
    thickness: 1,
    color: BORDER,
  });

  y -= 14;

  items.forEach((row, index) => {
    if (index % 2 === 1) {
      page.drawRectangle({
        x: margin,
        y: y - 6,
        width: tableWidth,
        height: 18,
        color: ROW_STRIPE,
      });
    }

    const values = [row.item, row.description, row.quantity, row.rate, row.amount];
    let colX = margin;
    values.forEach((value, colIndex) => {
      const column = LINE_COLUMNS[colIndex];
      const alignRight = colIndex >= 2;
      const display = truncatePdfText(value, column.width - 8, 9, font);
      const textWidth = font.widthOfTextAtSize(display, 9);
      page.drawText(display, {
        x: alignRight ? colX + column.width - textWidth - 4 : colX + 4,
        y,
        size: 9,
        font: colIndex === 4 ? fontBold : font,
        color: TEXT_DARK,
      });
      colX += column.width;
    });

    y -= 18;
  });

  page.drawLine({
    start: { x: margin, y: y + 4 },
    end: { x: margin + tableWidth, y: y + 4 },
    thickness: 1,
    color: BORDER,
  });

  return y - 16;
}

export function drawInvoiceTotalsAndTerms(
  page: PDFPage,
  terms: string[],
  totals: InvoiceTotals,
  startY: number,
  margin: number,
  contentWidth: number,
  font: PDFFont,
  fontBold: PDFFont,
): number {
  const { width } = page.getSize();
  const totalsWidth = 200;
  const totalsX = width - margin - totalsWidth;

  page.drawText("Terms", {
    x: margin,
    y: startY,
    size: 10,
    font: fontBold,
    color: TEXT_DARK,
  });

  let termsY = startY - 16;
  for (const line of terms) {
    page.drawText(line, {
      x: margin,
      y: termsY,
      size: 9,
      font,
      color: TEXT_MUTED,
      maxWidth: contentWidth - totalsWidth - 24,
    });
    termsY -= 14;
  }

  const rows: Array<[string, string]> = [
    ["Subtotal", totals.subtotal],
    ...(totals.discount ? [["Discount", totals.discount] as [string, string]] : []),
    ...(totals.taxRate ? [["Tax Rate", totals.taxRate] as [string, string]] : []),
    ...(totals.tax ? [["Tax", totals.tax] as [string, string]] : []),
    ["Total", totals.total],
  ];

  let totalsY = startY;
  for (const [index, [label, value]] of rows.entries()) {
    const isTotal = index === rows.length - 1;
    if (isTotal) {
      page.drawLine({
        start: { x: totalsX, y: totalsY + 6 },
        end: { x: totalsX + totalsWidth, y: totalsY + 6 },
        thickness: 1,
        color: BORDER,
      });
      totalsY -= 8;
      const valueWidth = fontBold.widthOfTextAtSize(value, 11);
      page.drawRectangle({
        x: totalsX + totalsWidth - valueWidth - 16,
        y: totalsY - 14,
        width: valueWidth + 12,
        height: 20,
        color: BRAND_HIGHLIGHT,
      });
    }

    page.drawText(label, {
      x: totalsX,
      y: totalsY,
      size: isTotal ? 11 : 9,
      font: fontBold,
      color: TEXT_DARK,
    });

    const valueWidth = (isTotal ? fontBold : font).widthOfTextAtSize(value, isTotal ? 11 : 9);
    page.drawText(value, {
      x: totalsX + totalsWidth - valueWidth,
      y: totalsY,
      size: isTotal ? 11 : 9,
      font: isTotal ? fontBold : font,
      color: TEXT_DARK,
    });

    totalsY -= isTotal ? 22 : 18;
  }

  return Math.min(termsY, totalsY) - 24;
}

export function drawInvoiceFooterBar(page: PDFPage, font: PDFFont) {
  const { width } = page.getSize();
  const barHeight = 36;
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height: barHeight,
    color: BRAND_PRIMARY,
  });

  const message = "Thank you for your business!";
  const textWidth = font.widthOfTextAtSize(message, 11);
  page.drawText(message, {
    x: (width - textWidth) / 2,
    y: 12,
    size: 11,
    font,
    color: WHITE,
  });
}
