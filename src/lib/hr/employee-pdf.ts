import { PDFDocument, type PDFFont, type PDFPage } from "pdf-lib";
import { regionLabel } from "@/lib/hr/employee-form";
import {
  A4_PORTRAIT,
  BORDER,
  BRAND_ORANGE,
  PANEL,
  TEXT_DARK,
  TEXT_MUTED,
  createBrandedPdfFonts,
  drawBrandedFooter,
  drawBrandedHeader,
  embedBrandLogo,
  formatPdfDate,
  formatPdfDateTime,
  splitPdfLines,
} from "@/lib/accounts/uae-pdf-shared";
import { getHrDocumentStatusMeta } from "@/lib/hr/employee-document-status";
import type { DocumentChecklistItem } from "@/lib/hr/employee-form";
import type { HrEmployee, HrEmployeeFormData } from "@/lib/auth/types";

const HR_PDF_FOOTER =
  "This document is generated from Searock Real Estate CRM for internal HR record keeping.";

type PdfLayout = {
  pdfDoc: PDFDocument;
  page: PDFPage;
  font: PDFFont;
  fontBold: PDFFont;
  margin: number;
  contentWidth: number;
  pageHeight: number;
  minY: number;
  cursorY: number;
};

function labelizeKey(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function flattenRecord(record: Record<string, string>) {
  return Object.entries(record)
    .filter(([, value]) => value)
    .map(([key, value]) => [labelizeKey(key), value] as const);
}

function flattenChecklist(checklist: Record<string, DocumentChecklistItem>) {
  return Object.entries(checklist).map(
    ([key, item]) =>
      [
        labelizeKey(key),
        `Submitted: ${item.submitted ? "Yes" : "No"} • Verified: ${item.verified ? "Yes" : "No"}`,
      ] as const,
  );
}

function measureKeyValueItem(value: string, contentWidth: number, fontBold: PDFFont) {
  const lines = splitPdfLines(value || "—", contentWidth, 10, fontBold);
  return 12 + lines.length * 12 + 10;
}

function startNewPage(layout: PdfLayout) {
  drawBrandedFooter(layout.page, layout.font, HR_PDF_FOOTER);
  layout.page = layout.pdfDoc.addPage(A4_PORTRAIT);
  layout.cursorY = layout.pageHeight - layout.margin;
}

function ensureSpace(layout: PdfLayout, requiredHeight: number) {
  if (layout.cursorY - requiredHeight < layout.minY) {
    startNewPage(layout);
  }
}

function drawSectionTitle(layout: PdfLayout, title: string) {
  ensureSpace(layout, 28);
  layout.page.drawText(title, {
    x: layout.margin,
    y: layout.cursorY,
    size: 13,
    font: layout.fontBold,
    color: TEXT_DARK,
  });
  layout.cursorY -= 20;
}

function drawKeyValueBlock(
  layout: PdfLayout,
  items: ReadonlyArray<readonly [string, string]>,
) {
  for (const [label, value] of items) {
    const itemHeight = measureKeyValueItem(value, layout.contentWidth, layout.fontBold);
    ensureSpace(layout, itemHeight);

    layout.page.drawText(label.toUpperCase(), {
      x: layout.margin,
      y: layout.cursorY,
      size: 8,
      font: layout.font,
      color: TEXT_MUTED,
    });

    const lines = splitPdfLines(value || "—", layout.contentWidth, 10, layout.fontBold);
    lines.forEach((line, index) => {
      layout.page.drawText(line, {
        x: layout.margin,
        y: layout.cursorY - 12 - index * 12,
        size: 10,
        font: layout.fontBold,
        color: TEXT_DARK,
      });
    });

    layout.cursorY -= itemHeight;
  }
}

function drawSubsectionTitle(layout: PdfLayout, title: string) {
  ensureSpace(layout, 22);
  layout.page.drawText(title, {
    x: layout.margin,
    y: layout.cursorY,
    size: 11,
    font: layout.fontBold,
    color: TEXT_DARK,
  });
  layout.cursorY -= 16;
}

function drawRecordRows(
  layout: PdfLayout,
  title: string,
  rows: Array<Record<string, string>>,
) {
  if (rows.length === 0) {
    return;
  }

  drawSectionTitle(layout, title);

  rows.forEach((row, index) => {
    const items = flattenRecord(row);
    if (items.length === 0) {
      return;
    }

    drawSubsectionTitle(layout, `${title.replace(/ Details$/, "")} ${index + 1}`);
    drawKeyValueBlock(layout, items);
    layout.cursorY -= 4;
  });
}

function drawSignatureSection(layout: PdfLayout, employeeName: string, hrVerifierName?: string) {
  const blockHeight = 118;
  ensureSpace(layout, blockHeight + 24);
  drawSectionTitle(layout, "Signatures");

  const columnWidth = layout.contentWidth / 2 - 16;
  const leftX = layout.margin;
  const rightX = layout.margin + layout.contentWidth / 2 + 16;
  const lineY = layout.cursorY - 36;

  layout.page.drawText("Employee Signature", {
    x: leftX,
    y: layout.cursorY,
    size: 10,
    font: layout.fontBold,
    color: TEXT_DARK,
  });

  layout.page.drawText("HR Signature", {
    x: rightX,
    y: layout.cursorY,
    size: 10,
    font: layout.fontBold,
    color: TEXT_DARK,
  });

  layout.page.drawLine({
    start: { x: leftX, y: lineY },
    end: { x: leftX + columnWidth, y: lineY },
    thickness: 1,
    color: BORDER,
  });

  layout.page.drawLine({
    start: { x: rightX, y: lineY },
    end: { x: rightX + columnWidth, y: lineY },
    thickness: 1,
    color: BORDER,
  });

  layout.page.drawText(`Name: ${employeeName}`, {
    x: leftX,
    y: lineY - 18,
    size: 9,
    font: layout.font,
    color: TEXT_MUTED,
  });

  layout.page.drawText(`Name: ${hrVerifierName || ""}`, {
    x: rightX,
    y: lineY - 18,
    size: 9,
    font: layout.font,
    color: TEXT_MUTED,
  });

  layout.page.drawText("Date: ____________________", {
    x: leftX,
    y: lineY - 34,
    size: 9,
    font: layout.font,
    color: TEXT_MUTED,
  });

  layout.page.drawText("Date: ____________________", {
    x: rightX,
    y: lineY - 34,
    size: 9,
    font: layout.font,
    color: TEXT_MUTED,
  });

  layout.page.drawText("Sign above after reviewing this employee record.", {
    x: layout.margin,
    y: lineY - 54,
    size: 8,
    font: layout.font,
    color: TEXT_MUTED,
  });

  layout.cursorY = lineY - blockHeight;
}

export function buildHrEmployeePdfFilename(employee: HrEmployee) {
  const safeName = employee.full_name.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `employee-${safeName}-${employee.id.slice(0, 8)}.pdf`;
}

export async function buildHrEmployeePdf(employee: HrEmployee): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);
  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const status = getHrDocumentStatusMeta(employee);

  const margin = 48;
  const page = pdfDoc.addPage(A4_PORTRAIT);
  const { width, height } = page.getSize();
  const contentWidth = width - margin * 2;
  const minY = 72;

  const layout: PdfLayout = {
    pdfDoc,
    page,
    font,
    fontBold,
    margin,
    contentWidth,
    pageHeight: height,
    minY,
    cursorY: drawBrandedHeader(page, "Human Resources • Employee Record", font, fontBold, logo),
  };

  layout.page.drawText("Employee Profile", {
    x: margin,
    y: layout.cursorY,
    size: 18,
    font: fontBold,
    color: TEXT_DARK,
  });

  layout.cursorY -= 24;
  layout.page.drawText(`Generated: ${formatPdfDateTime(new Date().toISOString())}`, {
    x: margin,
    y: layout.cursorY,
    size: 10,
    font,
    color: TEXT_MUTED,
  });

  layout.cursorY -= 28;
  layout.page.drawRectangle({
    x: margin,
    y: layout.cursorY - 78,
    width: contentWidth,
    height: 78,
    color: PANEL,
    borderColor: BORDER,
    borderWidth: 1,
  });

  layout.page.drawText(employee.full_name, {
    x: margin + 16,
    y: layout.cursorY - 28,
    size: 18,
    font: fontBold,
    color: BRAND_ORANGE,
  });

  layout.page.drawText(
    [
      employee.employee_region ? regionLabel(employee.employee_region) : "Employee",
      employee.designation ?? employee.position,
      employee.department,
    ]
      .filter(Boolean)
      .join(" • "),
    {
      x: margin + 16,
      y: layout.cursorY - 48,
      size: 10,
      font,
      color: TEXT_MUTED,
    },
  );

  layout.page.drawText(`Document status: ${status.label}`, {
    x: margin + 16,
    y: layout.cursorY - 64,
    size: 10,
    font: fontBold,
    color: TEXT_DARK,
  });

  layout.cursorY -= 96;

  const sections: Array<{ title: string; items: Array<readonly [string, string]> }> = [
    {
      title: "Summary",
      items: [
        ["Employee ID", employee.company_employee_id || "—"],
        ["Email", employee.email || "—"],
        ["Phone", employee.phone || "—"],
        ["Join Date", employee.join_date ? formatPdfDate(employee.join_date) : "—"],
        ["CNIC", employee.cnic || "—"],
        ["Offer Letter", employee.offer_letter_name || "—"],
        ["Signed Document", employee.signed_document_name || "—"],
        ["Added On", formatPdfDateTime(employee.created_at)],
      ],
    },
  ];

  if (formData.employee_info) {
    sections.push({ title: "Employee Information", items: flattenRecord(formData.employee_info) });
  }
  if (formData.personal_info) {
    sections.push({ title: "Personal Information", items: flattenRecord(formData.personal_info) });
  }
  if (formData.region_details) {
    sections.push({
      title: employee.employee_region === "uae" ? "UAE Employee Details" : "Pakistan Employee Details",
      items: flattenRecord(formData.region_details),
    });
  }
  if (formData.salary_info) {
    sections.push({ title: "Salary Information", items: flattenRecord(formData.salary_info) });
  }
  if (formData.documents_checklist) {
    sections.push({
      title: "Documents Checklist",
      items: flattenChecklist(formData.documents_checklist),
    });
  }
  if (formData.hr_verification) {
    sections.push({ title: "HR Verification", items: flattenRecord(formData.hr_verification) });
  }
  if (formData.employee_declaration) {
    sections.push({
      title: "Employee Declaration",
      items: flattenRecord(formData.employee_declaration),
    });
  }

  for (const section of sections) {
    if (section.items.length === 0) {
      continue;
    }

    drawSectionTitle(layout, section.title);
    drawKeyValueBlock(layout, section.items);
    layout.cursorY -= 8;
  }

  drawRecordRows(layout, "Education Details", formData.education ?? []);
  drawRecordRows(layout, "Employment History", formData.employment_history ?? []);
  drawRecordRows(layout, "References", formData.references ?? []);

  const hrVerifierName =
    formData.hr_verification?.hr_officer_name ||
    formData.hr_verification?.documents_verified_by;

  drawSignatureSection(
    layout,
    formData.employee_declaration?.employee_name || employee.full_name,
    hrVerifierName,
  );

  drawBrandedFooter(layout.page, font, HR_PDF_FOOTER);

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
