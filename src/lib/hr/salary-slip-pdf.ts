import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  companyForSalarySlipRegion,
  computeSlipAmounts,
  currencyCodeForRegion,
  formatSlipAmount,
  formatSalarySlipPeriod,
} from "@/lib/hr/salary-slip-calculations";
import type { HrEmployee, HrEmployeeFormData, HrSalarySlip } from "@/lib/auth/types";
import { formatCalendarDate } from "@/lib/dates";
import { regionLabel } from "@/lib/hr/employee-form";
import {
  SALARY_SLIP_HR_NAME,
  SALARY_SLIP_PAYMENT_FROM,
  SALARY_SLIP_PAYMENT_RECEIVERS,
} from "@/lib/hr/salary-slip-people";

export { formatSalarySlipPeriod } from "@/lib/hr/salary-slip-calculations";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 36;

const NAVY = rgb(28 / 255, 69 / 255, 135 / 255);
const LIGHT_BLUE = rgb(189 / 255, 214 / 255, 238 / 255);
const GOLD = rgb(255 / 255, 192 / 255, 0);
const TEXT_DARK = rgb(26 / 255, 26 / 255, 26 / 255);
const TEXT_MUTED = rgb(102 / 255, 102 / 255, 102 / 255);
const VALUE_BLUE = rgb(0 / 255, 112 / 255, 192 / 255);
const BORDER = rgb(208 / 255, 206 / 255, 206 / 255);
const WHITE = rgb(1, 1, 1);

const PAKISTAN_COMPANY = companyForSalarySlipRegion("pakistan");
const UAE_COMPANY = companyForSalarySlipRegion("uae");

export type SalarySlipPdfInput = {
  employee: HrEmployee;
  slip: HrSalarySlip;
};

function formatPayPeriod(monthValue: string) {
  return formatSalarySlipPeriod(monthValue).toUpperCase();
}

function formatPayPeriodLabel(monthValue: string) {
  return formatSalarySlipPeriod(monthValue);
}

function companyForRegion(region: HrEmployee["employee_region"]) {
  return region === "uae" ? UAE_COMPANY : PAKISTAN_COMPANY;
}

function currencyCode(region: HrEmployee["employee_region"]) {
  return currencyCodeForRegion(region);
}

function formatSlipDate(value: string | null | undefined) {
  return formatCalendarDate(value, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  y: number,
  size: number,
  font: PDFFont,
  color = TEXT_DARK,
) {
  const { width } = page.getSize();
  const textWidth = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: (width - textWidth) / 2,
    y,
    size,
    font,
    color,
  });
}

function drawSectionBar(
  page: PDFPage,
  label: string,
  y: number,
  width: number,
  x: number,
  fontBold: PDFFont,
) {
  page.drawRectangle({
    x,
    y: y - 18,
    width,
    height: 22,
    color: LIGHT_BLUE,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  page.drawText(label, {
    x: x + 8,
    y: y - 12,
    size: 9,
    font: fontBold,
    color: NAVY,
  });
}

function drawLabelValueGrid(
  page: PDFPage,
  rows: Array<[string, string]>,
  x: number,
  y: number,
  colWidth: number,
  font: PDFFont,
  fontBold: PDFFont,
) {
  let cursorY = y;
  const rowHeight = 18;

  for (const [label, value] of rows) {
    page.drawText(`${label}:`, {
      x: x + 6,
      y: cursorY,
      size: 8.5,
      font: fontBold,
      color: TEXT_DARK,
    });
    page.drawText(value || "—", {
      x: x + colWidth * 0.42,
      y: cursorY,
      size: 8.5,
      font,
      color: TEXT_DARK,
    });
    page.drawLine({
      start: { x, y: cursorY - 4 },
      end: { x: x + colWidth, y: cursorY - 4 },
      thickness: 0.4,
      color: BORDER,
    });
    cursorY -= rowHeight;
  }

  return cursorY;
}

function drawAmountCell(
  page: PDFPage,
  label: string,
  amount: number,
  x: number,
  y: number,
  width: number,
  font: PDFFont,
  fontBold: PDFFont,
  options?: { bold?: boolean; blue?: boolean },
) {
  const labelFont = options?.bold ? fontBold : font;
  page.drawText(label, {
    x: x + 8,
    y,
    size: 8.5,
    font: labelFont,
    color: TEXT_DARK,
  });

  const amountText = formatSlipAmount(amount);
  const amountFont = options?.bold ? fontBold : font;
  const amountWidth = amountFont.widthOfTextAtSize(amountText, 9);
  page.drawText(amountText, {
    x: x + width - amountWidth - 8,
    y,
    size: 9,
    font: amountFont,
    color: options?.blue ? VALUE_BLUE : TEXT_DARK,
  });
}

function buildEmployeeDetailRows(employee: HrEmployee, payPeriodLabel: string) {
  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const info = formData.employee_info ?? {};
  const personal = formData.personal_info ?? {};
  const regionDetails = formData.region_details ?? {};

  const left: Array<[string, string]> = [
    ["Employee Name", personal.full_name || employee.full_name],
    ["Designation", info.designation || employee.designation || employee.position || "—"],
    [
      "Department / Location",
      [info.department || employee.department, info.office_location].filter(Boolean).join(" / ") ||
        "—",
    ],
    [
      "CNIC No",
      regionDetails.cnic_number || employee.cnic || regionDetails.emirates_id_number || "—",
    ],
    ["Email", personal.personal_email || employee.email || "—"],
  ];

  const right: Array<[string, string]> = [
    ["Employee No", info.employee_id || employee.company_employee_id || "—"],
    ["Date of Joining", formatSlipDate(info.joining_date || employee.join_date)],
    ["Job Status", info.employment_type || "—"],
    ["Mobile Number", personal.mobile_number || employee.phone || "—"],
    ["Pay Period", payPeriodLabel],
  ];

  const address = personal.current_address || personal.permanent_address || "—";

  return { left, right, address };
}

function buildBankRows(employee: HrEmployee) {
  const formData = (employee.form_data ?? {}) as HrEmployeeFormData;
  const bank = formData.region_details ?? {};

  if (employee.employee_region === "uae") {
    return [
      ["Bank Name", bank.bank_name || "—"],
      ["Account Name", bank.account_name || "—"],
      ["IBAN", bank.iban_number || "—"],
    ] as Array<[string, string]>;
  }

  return [
    ["Bank Name", bank.bank_name || "—"],
    ["Account Title", bank.account_title || "—"],
    ["IBAN", bank.iban || "—"],
  ] as Array<[string, string]>;
}

export async function buildSalarySlipPdf({ employee, slip }: SalarySlipPdfInput) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage(A4);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontBoldOblique = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

  const { width, height } = page.getSize();
  const contentWidth = width - MARGIN * 2;
  const company = companyForRegion(employee.employee_region);
  const payPeriodUpper = formatPayPeriod(slip.pay_period_month);
  const payPeriodLabel = formatPayPeriodLabel(slip.pay_period_month);
  const amounts = computeSlipAmounts(employee, slip);
  const currency = currencyCode(employee.employee_region);

  let cursorY = height - MARGIN;

  drawCenteredText(page, company.name, cursorY, 16, fontBold, NAVY);
  cursorY -= 18;
  drawCenteredText(page, company.location, cursorY, 9, font, TEXT_MUTED);
  cursorY -= 16;

  page.drawRectangle({
    x: MARGIN,
    y: cursorY - 24,
    width: contentWidth,
    height: 26,
    color: NAVY,
  });
  drawCenteredText(page, `SALARY SLIP — ${payPeriodUpper}`, cursorY - 16, 11, fontBold, WHITE);
  cursorY -= 40;

  drawSectionBar(page, "EMPLOYEE DETAILS", cursorY, contentWidth, MARGIN, fontBold);
  cursorY -= 28;

  const { left, right, address } = buildEmployeeDetailRows(employee, payPeriodLabel);
  const colWidth = contentWidth / 2 - 4;

  page.drawRectangle({
    x: MARGIN,
    y: cursorY - left.length * 18 - 8,
    width: colWidth,
    height: left.length * 18 + 8,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  page.drawRectangle({
    x: MARGIN + colWidth + 8,
    y: cursorY - right.length * 18 - 8,
    width: colWidth,
    height: right.length * 18 + 8,
    borderColor: BORDER,
    borderWidth: 0.5,
  });

  const leftBottom = drawLabelValueGrid(page, left, MARGIN, cursorY, colWidth, font, fontBold);
  drawLabelValueGrid(page, right, MARGIN + colWidth + 8, cursorY, colWidth, font, fontBold);
  cursorY = Math.min(leftBottom, cursorY - right.length * 18) - 8;

  page.drawRectangle({
    x: MARGIN,
    y: cursorY - 22,
    width: contentWidth,
    height: 24,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  page.drawText("Address:", {
    x: MARGIN + 6,
    y: cursorY - 14,
    size: 8.5,
    font: fontBold,
    color: TEXT_DARK,
  });
  page.drawText(address, {
    x: MARGIN + 58,
    y: cursorY - 14,
    size: 8.5,
    font,
    color: TEXT_DARK,
  });
  cursorY -= 36;

  drawSectionBar(page, "BANK DETAILS", cursorY, contentWidth, MARGIN, fontBold);
  cursorY -= 28;

  const bankRows = buildBankRows(employee);
  page.drawRectangle({
    x: MARGIN,
    y: cursorY - bankRows.length * 18 - 8,
    width: contentWidth,
    height: bankRows.length * 18 + 8,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  cursorY = drawLabelValueGrid(page, bankRows, MARGIN, cursorY, contentWidth, font, fontBold) - 12;

  const halfWidth = contentWidth / 2;
  const tableHeight = 114;

  page.drawRectangle({
    x: MARGIN,
    y: cursorY - tableHeight,
    width: contentWidth,
    height: tableHeight,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  page.drawRectangle({
    x: MARGIN,
    y: cursorY - 22,
    width: halfWidth,
    height: 22,
    color: NAVY,
  });
  page.drawRectangle({
    x: MARGIN + halfWidth,
    y: cursorY - 22,
    width: halfWidth,
    height: 22,
    color: NAVY,
  });
  page.drawText("EARNINGS", {
    x: MARGIN + halfWidth / 2 - 24,
    y: cursorY - 14,
    size: 9,
    font: fontBold,
    color: WHITE,
  });
  page.drawText("DEDUCTIONS", {
    x: MARGIN + halfWidth + halfWidth / 2 - 30,
    y: cursorY - 14,
    size: 9,
    font: fontBold,
    color: WHITE,
  });
  page.drawLine({
    start: { x: MARGIN + halfWidth, y: cursorY - tableHeight },
    end: { x: MARGIN + halfWidth, y: cursorY },
    thickness: 0.5,
    color: BORDER,
  });

  let rowY = cursorY - 36;
  drawAmountCell(page, "Basic Salary", amounts.basicSalary, MARGIN, rowY, halfWidth, font, fontBold, {
    blue: true,
  });
  drawAmountCell(
    page,
    "Income Tax / Other Deductions",
    amounts.incomeTax,
    MARGIN + halfWidth,
    rowY,
    halfWidth,
    font,
    fontBold,
    { blue: true },
  );

  rowY -= 18;
  drawAmountCell(
    page,
    "Allowances (HRA, Medical, etc.)",
    amounts.allowances,
    MARGIN,
    rowY,
    halfWidth,
    font,
    fontBold,
    { blue: true },
  );
  drawAmountCell(
    page,
    amounts.otherDeductionLabel,
    amounts.otherDeduction,
    MARGIN + halfWidth,
    rowY,
    halfWidth,
    font,
    fontBold,
    { blue: true },
  );

  rowY -= 18;
  drawAmountCell(
    page,
    amounts.otherBonusLabel,
    amounts.otherBonus,
    MARGIN,
    rowY,
    halfWidth,
    font,
    fontBold,
    { blue: true },
  );

  rowY -= 18;
  page.drawLine({
    start: { x: MARGIN + 4, y: rowY + 10 },
    end: { x: MARGIN + halfWidth - 4, y: rowY + 10 },
    thickness: 0.5,
    color: BORDER,
  });
  page.drawLine({
    start: { x: MARGIN + halfWidth + 4, y: rowY + 10 },
    end: { x: MARGIN + contentWidth - 4, y: rowY + 10 },
    thickness: 0.5,
    color: BORDER,
  });
  drawAmountCell(page, "Gross Salary", amounts.grossSalary, MARGIN, rowY, halfWidth, font, fontBold, {
    bold: true,
  });
  drawAmountCell(
    page,
    "Total Deductions",
    amounts.totalDeductions,
    MARGIN + halfWidth,
    rowY,
    halfWidth,
    font,
    fontBold,
    { bold: true },
  );

  rowY -= 18;
  const payableLabel = `Salary Payable — ${payPeriodLabel.split(" ")[0]}`;
  page.drawText(payableLabel, {
    x: MARGIN + 8,
    y: rowY,
    size: 8.5,
    font: fontBoldOblique,
    color: TEXT_DARK,
  });
  const payableText = formatSlipAmount(amounts.netPay);
  const payableWidth = fontBoldOblique.widthOfTextAtSize(payableText, 9);
  page.drawText(payableText, {
    x: MARGIN + halfWidth - payableWidth - 8,
    y: rowY,
    size: 9,
    font: fontBoldOblique,
    color: VALUE_BLUE,
  });

  cursorY -= tableHeight + 16;

  page.drawRectangle({
    x: MARGIN,
    y: cursorY - 28,
    width: contentWidth,
    height: 30,
    color: GOLD,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  page.drawText("NET PAY", {
    x: MARGIN + 12,
    y: cursorY - 18,
    size: 12,
    font: fontBold,
    color: NAVY,
  });
  const netText = `${formatSlipAmount(amounts.netPay)} ${currency}`;
  const netWidth = fontBold.widthOfTextAtSize(netText, 12);
  page.drawText(netText, {
    x: MARGIN + contentWidth - netWidth - 12,
    y: cursorY - 18,
    size: 12,
    font: fontBold,
    color: NAVY,
  });

  cursorY -= 48;
  page.drawText("HR name", {
    x: MARGIN,
    y: cursorY,
    size: 8,
    font,
    color: TEXT_MUTED,
  });
  page.drawText(`Payment received from ${SALARY_SLIP_PAYMENT_FROM} by`, {
    x: MARGIN + contentWidth / 2,
    y: cursorY,
    size: 8,
    font,
    color: TEXT_MUTED,
  });

  cursorY -= 16;
  page.drawText(SALARY_SLIP_HR_NAME, {
    x: MARGIN,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: TEXT_DARK,
  });
  page.drawText(SALARY_SLIP_PAYMENT_RECEIVERS.join(" and "), {
    x: MARGIN + contentWidth / 2,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: TEXT_DARK,
  });

  cursorY -= 28;
  page.drawText(
    `Generated via Searock Real Estate CRM • ${regionLabel(employee.employee_region ?? "pakistan")} payroll`,
    {
      x: MARGIN,
      y: cursorY,
      size: 7.5,
      font,
      color: TEXT_MUTED,
    },
  );

  return Buffer.from(await pdfDoc.save());
}

export function buildSalarySlipPdfFilename(employee: HrEmployee, slip: HrSalarySlip) {
  const month = slip.pay_period_month.slice(0, 7);
  const slug = employee.full_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `salary-slip-${slug}-${month}.pdf`;
}
