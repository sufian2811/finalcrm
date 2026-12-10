import fs from "node:fs";
import path from "node:path";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFImage,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { BRAND_LOGO_PATH, COMPANY_NAME } from "@/lib/brand/constants";
import { formatCalendarDate, formatDisplayDateTime } from "@/lib/dates";

export const BRAND_PRIMARY = rgb(42 / 255, 100 / 255, 120 / 255);
/** @deprecated Use BRAND_PRIMARY — kept for existing imports */
export const BRAND_ORANGE = BRAND_PRIMARY;
export const BRAND_HIGHLIGHT = rgb(217 / 255, 234 / 255, 247 / 255);
export const TEXT_DARK = rgb(26 / 255, 26 / 255, 26 / 255);
export const TEXT_MUTED = rgb(102 / 255, 102 / 255, 102 / 255);
export const BORDER = rgb(224 / 255, 221 / 255, 217 / 255);
export const PANEL = rgb(250 / 255, 249 / 255, 247 / 255);
export const ROW_STRIPE = rgb(245 / 255, 245 / 255, 245 / 255);
export const WHITE = rgb(1, 1, 1);
export const TABLE_HEADER = rgb(250 / 255, 249 / 255, 247 / 255);

export const A4_PORTRAIT: [number, number] = [595.28, 841.89];
export const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

export function formatPdfDate(value: string) {
  return formatCalendarDate(value, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }, "en-AE");
}

export function formatPdfDateTime(value: string) {
  return formatDisplayDateTime(value, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }, "en-AE");
}

export function splitPdfLines(text: string, maxWidth: number, fontSize: number, font: PDFFont) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return ["—"];
  }

  const lines: string[] = [];
  let current = words[0] ?? "";

  for (const word of words.slice(1)) {
    const candidate = `${current} ${word}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  lines.push(current);
  return lines;
}

export function truncatePdfText(text: string, maxWidth: number, fontSize: number, font: PDFFont) {
  const value = text || "—";
  if (font.widthOfTextAtSize(value, fontSize) <= maxWidth) {
    return value;
  }

  let trimmed = value;
  while (trimmed.length > 1 && font.widthOfTextAtSize(`${trimmed}…`, fontSize) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }

  return `${trimmed}…`;
}

export async function createBrandedPdfFonts(pdfDoc: PDFDocument) {
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  return { font, fontBold };
}

export async function embedBrandLogo(pdfDoc: PDFDocument): Promise<PDFImage | null> {
  try {
    const logoPath = path.join(process.cwd(), BRAND_LOGO_PATH);
    if (!fs.existsSync(logoPath)) {
      return null;
    }
    const bytes = fs.readFileSync(logoPath);
    return logoPath.endsWith(".png")
      ? await pdfDoc.embedPng(bytes)
      : await pdfDoc.embedJpg(bytes);
  } catch {
    return null;
  }
}

export function drawBrandedHeader(
  page: PDFPage,
  subtitle: string,
  font: PDFFont,
  fontBold: PDFFont,
  logo: PDFImage | null = null,
) {
  const { width, height } = page.getSize();
  const margin = 48;
  const headerHeight = 92;
  const topY = height - headerHeight;

  page.drawRectangle({
    x: 0,
    y: topY,
    width,
    height: headerHeight,
    color: BRAND_PRIMARY,
  });

  let textX = margin;

  if (logo) {
    const logoHeight = 44;
    const scale = logoHeight / logo.height;
    const logoWidth = logo.width * scale;
    page.drawImage(logo, {
      x: margin,
      y: topY + 24,
      width: logoWidth,
      height: logoHeight,
    });
    textX = margin + logoWidth + 20;
  }

  page.drawText(COMPANY_NAME, {
    x: textX,
    y: height - 52,
    size: logo ? 16 : 20,
    font: fontBold,
    color: WHITE,
  });

  page.drawText(subtitle, {
    x: textX,
    y: height - 72,
    size: 11,
    font,
    color: WHITE,
  });

  return height - 118;
}

export function drawBrandedFooter(
  page: PDFPage,
  font: PDFFont,
  message = `This document is generated from ${COMPANY_NAME} CRM for internal record keeping.`,
) {
  const { width } = page.getSize();
  const margin = 48;
  const contentWidth = width - margin * 2;

  page.drawLine({
    start: { x: margin, y: 56 },
    end: { x: width - margin, y: 56 },
    thickness: 1,
    color: BORDER,
  });

  page.drawText(message, {
    x: margin,
    y: 40,
    size: 9,
    font,
    color: TEXT_MUTED,
    maxWidth: contentWidth,
  });
}
