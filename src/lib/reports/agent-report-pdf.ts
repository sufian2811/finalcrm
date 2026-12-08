import { PDFDocument, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import {
  A4_LANDSCAPE,
  BORDER,
  BRAND_PRIMARY,
  PANEL,
  TABLE_HEADER,
  TEXT_DARK,
  TEXT_MUTED,
  WHITE,
  createBrandedPdfFonts,
  drawBrandedHeader,
  embedBrandLogo,
  truncatePdfText,
} from "@/lib/accounts/uae-pdf-shared";
import type { AgentReportAgent, AgentReportData } from "@/lib/reports/agent-report-data";
import {
  REPORT_PIPELINE_STAGES,
  computeAgentMetrics,
  statusLabel,
  type AgentMetrics,
} from "@/lib/reports/agent-report-metrics";

const MARGIN = 48;
const PAGE_WIDTH = A4_LANDSCAPE[0];
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const MIN_Y = 72;

type Column = {
  label: string;
  width: number;
  align?: "left" | "right";
  /** Render the cell as a horizontal bar; the cell value is a 0-100 percentage. */
  bar?: boolean;
};

type Formatters = {
  stamp: (iso: string | null | undefined) => string;
  day: (iso: string | null | undefined) => string;
  time: (iso: string | null | undefined) => string;
};

function createFormatters(timeZone: string): Formatters {
  const safeZone = (() => {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone }).format(new Date());
      return timeZone;
    } catch {
      return "UTC";
    }
  })();

  const dateTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const dateOnly = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timeOnly = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const guard = (iso: string | null | undefined) => {
    if (!iso) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  return {
    stamp: (iso) => {
      const date = guard(iso);
      return date ? dateTime.format(date).replace(",", "") : "—";
    },
    day: (iso) => {
      const date = guard(iso);
      return date ? dateOnly.format(date) : "—";
    },
    time: (iso) => {
      const date = guard(iso);
      return date ? timeOnly.format(date) : "—";
    },
  };
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatPercent(value: number) {
  return `${value}%`;
}

/** Sequential page writer: tables flow across pages and repeat their headers. */
class ReportWriter {
  private pages: PDFPage[] = [];
  private readonly pdfDoc: PDFDocument;
  private readonly font: PDFFont;
  private readonly fontBold: PDFFont;
  private readonly logo: PDFImage | null;
  private subtitle: string;
  page!: PDFPage;
  cursorY = 0;

  constructor(
    pdfDoc: PDFDocument,
    font: PDFFont,
    fontBold: PDFFont,
    logo: PDFImage | null,
    subtitle: string,
  ) {
    this.pdfDoc = pdfDoc;
    this.font = font;
    this.fontBold = fontBold;
    this.logo = logo;
    this.subtitle = subtitle;
    this.addPage();
  }

  setSubtitle(subtitle: string) {
    this.subtitle = subtitle;
  }

  addPage() {
    this.page = this.pdfDoc.addPage(A4_LANDSCAPE);
    this.pages.push(this.page);
    this.cursorY = drawBrandedHeader(this.page, this.subtitle, this.font, this.fontBold, this.logo);
    return this.page;
  }

  /** Reserve vertical room, breaking to a new page when the block will not fit. */
  ensure(height: number) {
    if (this.cursorY - height < MIN_Y) {
      this.addPage();
      return true;
    }
    return false;
  }

  title(rawText: string, size = 15) {
    const text = sanitise(rawText);
    this.ensure(size + 14);
    this.page.drawText(text, {
      x: MARGIN,
      y: this.cursorY - size,
      size,
      font: this.fontBold,
      color: TEXT_DARK,
    });
    this.cursorY -= size + 10;
  }

  sectionTitle(text: string) {
    this.ensure(42);
    this.page.drawRectangle({
      x: MARGIN,
      y: this.cursorY - 22,
      width: CONTENT_WIDTH,
      height: 22,
      color: BRAND_PRIMARY,
    });
    this.page.drawText(text.toUpperCase(), {
      x: MARGIN + 10,
      y: this.cursorY - 15,
      size: 9.5,
      font: this.fontBold,
      color: WHITE,
    });
    this.cursorY -= 30;
  }

  caption(rawText: string, size = 9) {
    const lines = this.wrap(sanitise(rawText), CONTENT_WIDTH, size, this.font);
    this.ensure(lines.length * (size + 3) + 4);
    for (const line of lines) {
      this.page.drawText(line, {
        x: MARGIN,
        y: this.cursorY - size,
        size,
        font: this.font,
        color: TEXT_MUTED,
      });
      this.cursorY -= size + 3;
    }
    this.cursorY -= 4;
  }

  private wrap(text: string, maxWidth: number, size: number, font: PDFFont) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return ["—"];
    const lines: string[] = [];
    let current = words[0];
    for (const word of words.slice(1)) {
      const candidate = `${current} ${word}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
    return lines;
  }

  tiles(items: Array<{ label: string; value: string }>) {
    if (items.length === 0) return;
    const gap = 10;
    const tileWidth = (CONTENT_WIDTH - gap * (items.length - 1)) / items.length;
    const tileHeight = 50;
    this.ensure(tileHeight + 14);
    const top = this.cursorY;

    items.forEach((item, index) => {
      const x = MARGIN + index * (tileWidth + gap);
      this.page.drawRectangle({
        x,
        y: top - tileHeight,
        width: tileWidth,
        height: tileHeight,
        color: PANEL,
        borderColor: BORDER,
        borderWidth: 1,
      });
      this.page.drawText(truncatePdfText(item.label.toUpperCase(), tileWidth - 16, 7.5, this.font), {
        x: x + 8,
        y: top - 17,
        size: 7.5,
        font: this.font,
        color: TEXT_MUTED,
      });
      this.page.drawText(truncatePdfText(sanitise(item.value), tileWidth - 16, 14, this.fontBold), {
        x: x + 8,
        y: top - 38,
        size: 14,
        font: this.fontBold,
        color: TEXT_DARK,
      });
    });

    this.cursorY = top - tileHeight - 14;
  }

  keyValues(pairs: Array<{ label: string; value: string }>, columns = 2) {
    const gap = 14;
    const cellWidth = (CONTENT_WIDTH - gap * (columns - 1)) / columns;
    const rowHeight = 28;

    for (let index = 0; index < pairs.length; index += columns) {
      this.ensure(rowHeight + 2);
      const top = this.cursorY;
      const slice = pairs.slice(index, index + columns);

      slice.forEach((pair, column) => {
        const x = MARGIN + column * (cellWidth + gap);
        this.page.drawText(truncatePdfText(pair.label.toUpperCase(), cellWidth, 7.5, this.font), {
          x,
          y: top - 10,
          size: 7.5,
          font: this.font,
          color: TEXT_MUTED,
        });
        this.page.drawText(truncatePdfText(sanitise(pair.value), cellWidth, 10, this.fontBold), {
          x,
          y: top - 23,
          size: 10,
          font: this.fontBold,
          color: TEXT_DARK,
        });
      });

      this.page.drawLine({
        start: { x: MARGIN, y: top - rowHeight },
        end: { x: MARGIN + CONTENT_WIDTH, y: top - rowHeight },
        thickness: 0.5,
        color: BORDER,
      });
      this.cursorY = top - rowHeight;
    }

    this.cursorY -= 8;
  }

  table(options: {
    columns: Column[];
    rows: string[][];
    fontSize?: number;
    rowHeight?: number;
    emptyMessage?: string;
  }) {
    const { columns, rows } = options;
    const fontSize = options.fontSize ?? 8;
    const rowHeight = options.rowHeight ?? 13;
    const tableWidth = columns.reduce((sum, column) => sum + column.width, 0);

    if (rows.length === 0) {
      this.ensure(24);
      const lines = this.wrap(options.emptyMessage ?? "No records found.", CONTENT_WIDTH, 8.5, this.font);
      for (const line of lines) {
        this.page.drawText(line, {
          x: MARGIN,
          y: this.cursorY - 10,
          size: 8.5,
          font: this.font,
          color: TEXT_MUTED,
        });
        this.cursorY -= 12;
      }
      this.cursorY -= 10;
      return;
    }

    const drawHeader = () => {
      this.page.drawRectangle({
        x: MARGIN,
        y: this.cursorY - 16,
        width: tableWidth,
        height: 16,
        color: TABLE_HEADER,
        borderColor: BORDER,
        borderWidth: 1,
      });
      let x = MARGIN;
      for (const column of columns) {
        const label = truncatePdfText(column.label.toUpperCase(), column.width - 6, 7.5, this.fontBold);
        const textX = column.align === "right"
          ? x + column.width - 4 - this.fontBold.widthOfTextAtSize(label, 7.5)
          : x + 4;
        this.page.drawText(label, {
          x: textX,
          y: this.cursorY - 11,
          size: 7.5,
          font: this.fontBold,
          color: TEXT_MUTED,
        });
        x += column.width;
      }
      this.cursorY -= 16;
    };

    this.ensure(16 + rowHeight * 2);
    drawHeader();

    rows.forEach((row, rowIndex) => {
      if (this.cursorY - rowHeight < MIN_Y) {
        this.addPage();
        drawHeader();
      }

      if (rowIndex % 2 === 1) {
        this.page.drawRectangle({
          x: MARGIN,
          y: this.cursorY - rowHeight,
          width: tableWidth,
          height: rowHeight,
          color: PANEL,
        });
      }

      let x = MARGIN;
      row.forEach((rawValue, columnIndex) => {
        const column = columns[columnIndex];
        if (!column) return;

        if (column.bar) {
          const share = Math.max(0, Math.min(100, Number(rawValue) || 0));
          const trackWidth = column.width - 8;
          const barHeight = Math.max(4, rowHeight - 7);
          const barY = this.cursorY - rowHeight + (rowHeight - barHeight) / 2;
          this.page.drawRectangle({
            x: x + 4,
            y: barY,
            width: trackWidth,
            height: barHeight,
            color: WHITE,
            borderColor: BORDER,
            borderWidth: 0.4,
          });
          if (share > 0) {
            this.page.drawRectangle({
              x: x + 4,
              y: barY,
              width: Math.max(1, (trackWidth * share) / 100),
              height: barHeight,
              color: BRAND_PRIMARY,
            });
          }
          x += column.width;
          return;
        }

        const value = truncatePdfText(sanitise(rawValue), column.width - 8, fontSize, this.font);
        const textX = column.align === "right"
          ? x + column.width - 4 - this.font.widthOfTextAtSize(value, fontSize)
          : x + 4;
        this.page.drawText(value, {
          x: textX,
          y: this.cursorY - rowHeight + (rowHeight - fontSize) / 2 + 1,
          size: fontSize,
          font: this.font,
          color: TEXT_DARK,
        });
        x += column.width;
      });

      this.page.drawLine({
        start: { x: MARGIN, y: this.cursorY - rowHeight },
        end: { x: MARGIN + tableWidth, y: this.cursorY - rowHeight },
        thickness: 0.4,
        color: BORDER,
      });

      this.cursorY -= rowHeight;
    });

    this.cursorY -= 10;
  }

  /** Footers carry page numbers, so they are stamped once the total is known. */
  stampFooters(footerMessage: string) {
    const total = this.pages.length;
    this.pages.forEach((page, index) => {
      page.drawLine({
        start: { x: MARGIN, y: 56 },
        end: { x: PAGE_WIDTH - MARGIN, y: 56 },
        thickness: 1,
        color: BORDER,
      });
      page.drawText(truncatePdfText(sanitise(footerMessage), CONTENT_WIDTH - 90, 8, this.font), {
        x: MARGIN,
        y: 40,
        size: 8,
        font: this.font,
        color: TEXT_MUTED,
      });
      const pageLabel = `Page ${index + 1} of ${total}`;
      page.drawText(pageLabel, {
        x: PAGE_WIDTH - MARGIN - this.fontBold.widthOfTextAtSize(pageLabel, 8),
        y: 40,
        size: 8,
        font: this.fontBold,
        color: TEXT_MUTED,
      });
    });
    return total;
  }
}

/**
 * The standard PDF fonts are WinAnsi-only, so anything outside that range
 * (emoji, Arabic, smart quotes from imported CSVs) must be replaced rather
 * than thrown at pdf-lib, which would fail the whole document.
 */
function sanitise(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  let output = "";
  for (const char of value.normalize("NFC")) {
    const code = char.codePointAt(0) ?? 0;
    if (char === "—") {
      output += char;
      continue;
    }
    if (code === 9 || code === 10 || code === 13) {
      output += " ";
      continue;
    }
    if (code >= 32 && code <= 126) {
      output += char;
      continue;
    }
    if (code >= 160 && code <= 255) {
      output += char;
      continue;
    }
    if (char === "‘" || char === "’") {
      output += "'";
      continue;
    }
    if (char === "“" || char === "”") {
      output += '"';
      continue;
    }
    if (char === "–") {
      output += "-";
      continue;
    }
    output += "?";
  }
  const trimmed = output.replace(/\s+/g, " ").trim();
  return trimmed === "" ? "—" : trimmed;
}

function agentLabel(agent: AgentReportAgent) {
  return agent.profile.display_name?.trim() || agent.profile.email;
}

function overviewSection(
  writer: ReportWriter,
  data: AgentReportData,
  metricsByAgent: Map<string, AgentMetrics>,
  formatters: Formatters,
) {
  writer.title("Agent Performance & Activity Report", 20);
  writer.caption(
    `${data.companyName} - CRM agent audit report. All timestamps are shown in ${data.timezone} ` +
      "on a 24-hour clock and are reproduced from the CRM audit tables rather than re-derived.",
  );

  const totals = { assigned: 0, worked: 0, closed: 0, lost: 0, updates: 0, tasks: 0 };
  for (const agent of data.agents) {
    const metrics = metricsByAgent.get(agent.profile.id);
    if (!metrics) continue;
    totals.assigned += metrics.assigned;
    totals.worked += metrics.worked;
    totals.closed += metrics.closed;
    totals.lost += metrics.lost;
    totals.updates += metrics.statusUpdates;
    totals.tasks += metrics.tasksTotal;
  }

  writer.keyValues(
    [
      { label: "Report generated", value: formatters.stamp(data.generatedAt) },
      { label: "Report timezone", value: data.timezone },
      { label: "Agents in scope", value: String(data.agents.length) },
      {
        label: "Scope",
        value: data.filters.agentEmails.length > 0 ? data.filters.agentEmails.join(", ") : "All agent accounts",
      },
    ],
    2,
  );

  writer.sectionTitle("Consolidated Totals");
  writer.tiles([
    { label: "Assigned Leads", value: formatNumber(totals.assigned) },
    { label: "Leads Worked", value: formatNumber(totals.worked) },
    { label: "Currently Closed", value: formatNumber(totals.closed) },
    { label: "Currently Lost", value: formatNumber(totals.lost) },
    { label: "Status Updates", value: formatNumber(totals.updates) },
    { label: "Follow-up Tasks", value: formatNumber(totals.tasks) },
  ]);

  writer.sectionTitle("Agent Comparison");
  writer.caption(
    "Lead counts are the live status of every lead currently assigned to the agent. Status updates count " +
      "entries the agent personally wrote to the lead status audit log.",
  );

  writer.table({
    columns: [
      { label: "Agent", width: 150 },
      { label: "Assigned", width: 52, align: "right" },
      { label: "New", width: 44, align: "right" },
      { label: "Assg", width: 38, align: "right" },
      { label: "F/Up", width: 38, align: "right" },
      { label: "Intr", width: 36, align: "right" },
      { label: "Denied", width: 44, align: "right" },
      { label: "Closed", width: 44, align: "right" },
      { label: "Lost", width: 38, align: "right" },
      { label: "Conv %", width: 46, align: "right" },
      { label: "Updates", width: 50, align: "right" },
      { label: "Days", width: 36, align: "right" },
      { label: "Last Activity", width: 128 },
    ],
    rowHeight: 15,
    rows: data.agents.map((agent) => {
      const metrics = metricsByAgent.get(agent.profile.id)!;
      return [
        agentLabel(agent),
        formatNumber(metrics.assigned),
        formatNumber(metrics.byStatus.new),
        formatNumber(metrics.byStatus.assigned),
        formatNumber(metrics.byStatus.follow_up),
        formatNumber(metrics.byStatus.interested),
        formatNumber(metrics.byStatus.call_denied),
        formatNumber(metrics.byStatus.closed),
        formatNumber(metrics.byStatus.lost),
        formatPercent(metrics.conversionRate),
        formatNumber(metrics.statusUpdates),
        formatNumber(metrics.activeDays),
        formatters.stamp(metrics.lastTouchAt),
      ];
    }),
    emptyMessage: "No agent accounts matched this report's scope.",
  });

  writer.sectionTitle("Report Contents");
  const contents = [
    "Account profile metadata, with account creation and last-update timestamps",
    "Headline performance tiles and derived rates (conversion, loss, contact coverage)",
    "Activity window: first and last assignment, first and last status update, last recorded touch",
    "Lead status distribution and lead source distribution",
    "Status transition summary: every from-to pair the agent performed, with counts",
    "Day-by-day activity log, including the first and last update time of each active day",
    "Full status change audit trail: one row per change with its exact timestamp",
    "Follow-up tasks with scheduled, due and completion timestamps",
    "Logged call, note and message activities",
    "Lead assignment events received",
    "Notifications delivered, with read timestamps",
    data.filters.includeLeadRegister
      ? "Complete assigned-lead register, with per-lead created and last-updated timestamps"
      : "Assigned-lead register omitted (summary mode)",
  ];
  writer.table({
    columns: [
      { label: "#", width: 26, align: "right" },
      { label: "Section included for every agent in scope", width: 520 },
    ],
    rowHeight: 14,
    rows: contents.map((line, index) => [String(index + 1), line]),
  });

  if (data.missingEmails.length > 0) {
    writer.sectionTitle("Requested Accounts Not Found");
    writer.table({
      columns: [{ label: "Email requested but not present in profiles", width: 320 }],
      rowHeight: 14,
      rows: data.missingEmails.map((email) => [email]),
    });
  }
}

function agentSection(
  writer: ReportWriter,
  data: AgentReportData,
  agent: AgentReportAgent,
  metrics: AgentMetrics,
  formatters: Formatters,
  index: number,
  total: number,
) {
  writer.setSubtitle(`Agent ${index + 1} of ${total} - ${agent.profile.email}`);
  writer.addPage();

  writer.title(agentLabel(agent), 18);
  writer.caption(
    `Agent account ${agent.profile.email} - role ${agent.profile.role} - account status ${agent.profile.status}.`,
  );

  writer.sectionTitle("Account Profile");
  writer.keyValues(
    [
      { label: "Email", value: agent.profile.email },
      { label: "Display name", value: agent.profile.display_name?.trim() || "Not set" },
      { label: "Role", value: statusLabel(agent.profile.role) },
      { label: "Account status", value: statusLabel(agent.profile.status) },
      { label: "Primary admin", value: agent.profile.is_primary_admin ? "Yes" : "No" },
      { label: "Profile id", value: agent.profile.id },
      { label: "Account created", value: formatters.stamp(agent.profile.created_at) },
      { label: "Profile last updated", value: formatters.stamp(agent.profile.updated_at) },
    ],
    2,
  );

  writer.sectionTitle("Headline Performance");
  writer.tiles([
    { label: "Assigned Leads", value: formatNumber(metrics.assigned) },
    { label: "Leads Worked", value: formatNumber(metrics.worked) },
    { label: "Untouched (New)", value: formatNumber(metrics.untouched) },
    { label: "Closed Now", value: formatNumber(metrics.closed) },
    { label: "Lost Now", value: formatNumber(metrics.lost) },
    { label: "Open Pipeline", value: formatNumber(metrics.openPipeline) },
  ]);
  writer.tiles([
    { label: "Conversion Rate", value: formatPercent(metrics.conversionRate) },
    { label: "Loss Rate", value: formatPercent(metrics.lossRate) },
    { label: "Contact Coverage", value: formatPercent(metrics.contactRate) },
    { label: "Status Updates", value: formatNumber(metrics.statusUpdates) },
    { label: "Active Days", value: formatNumber(metrics.activeDays) },
    { label: "Updates / Active Day", value: String(metrics.averageUpdatesPerActiveDay) },
  ]);
  writer.caption(
    `This agent moved ${formatNumber(metrics.closedEver)} lead(s) into Closed at some point, against ` +
      `${formatNumber(metrics.closed)} currently sitting in Closed. Conversion, loss and contact coverage ` +
      "are measured against the agent's currently assigned leads.",
  );

  writer.sectionTitle("Activity Window");
  writer.keyValues(
    [
      { label: "First assigned lead created", value: formatters.stamp(metrics.firstLeadAssignedAt) },
      { label: "Latest assigned lead created", value: formatters.stamp(metrics.lastLeadAssignedAt) },
      { label: "First status update", value: formatters.stamp(metrics.firstStatusChangeAt) },
      { label: "Latest status update", value: formatters.stamp(metrics.lastStatusChangeAt) },
      { label: "Last recorded touch", value: formatters.stamp(metrics.lastTouchAt) },
      { label: "Days with recorded activity", value: formatNumber(metrics.activeDays) },
    ],
    2,
  );

  writer.sectionTitle("Lead Status Distribution");
  writer.table({
    columns: [
      { label: "Status", width: 150 },
      { label: "Leads", width: 70, align: "right" },
      { label: "% of Assigned", width: 90, align: "right" },
      { label: "Share", width: 300, bar: true },
    ],
    rowHeight: 14,
    rows: REPORT_PIPELINE_STAGES.map((stage) => {
      const count = metrics.byStatus[stage] ?? 0;
      const share = metrics.assigned > 0 ? Math.round((count / metrics.assigned) * 100) : 0;
      return [statusLabel(stage), formatNumber(count), `${share}%`, String(share)];
    }),
  });

  writer.sectionTitle("Lead Source Distribution");
  writer.table({
    columns: [
      { label: "Source", width: 260 },
      { label: "Leads", width: 70, align: "right" },
      { label: "% of Assigned", width: 90, align: "right" },
      { label: "Share", width: 300, bar: true },
    ],
    rowHeight: 14,
    rows: metrics.bySource.map((row) => {
      const share = metrics.assigned > 0 ? Math.round((row.count / metrics.assigned) * 100) : 0;
      return [row.source, formatNumber(row.count), `${share}%`, String(share)];
    }),
    emptyMessage: "No leads assigned, so there are no sources to report.",
  });

  writer.sectionTitle("Status Transition Summary");
  writer.table({
    columns: [
      { label: "Transition", width: 260 },
      { label: "Times Performed", width: 100, align: "right" },
      { label: "% of Updates", width: 90, align: "right" },
    ],
    rowHeight: 14,
    rows: metrics.transitions.map((row) => [
      row.transition
        .split(" -> ")
        .map((part) => statusLabel(part))
        .join("  >  "),
      formatNumber(row.count),
      `${metrics.statusUpdates > 0 ? Math.round((row.count / metrics.statusUpdates) * 100) : 0}%`,
    ]),
    emptyMessage: "This agent has not changed the status of any lead yet.",
  });

  writer.sectionTitle("Daily Activity Log");
  writer.caption(
    "One row per calendar day on which the agent changed a lead status, with the first and last update time of that day.",
  );
  writer.table({
    columns: [
      { label: "Date", width: 84 },
      { label: "Updates", width: 50, align: "right" },
      { label: "First Update", width: 66, align: "right" },
      { label: "Last Update", width: 66, align: "right" },
      { label: "Closed", width: 44, align: "right" },
      { label: "Lost", width: 40, align: "right" },
      { label: "Denied", width: 44, align: "right" },
      { label: "Follow-up", width: 56, align: "right" },
      { label: "Interested", width: 56, align: "right" },
      { label: "Assigned", width: 52, align: "right" },
      { label: "Back To New", width: 66, align: "right" },
    ],
    rowHeight: 13,
    rows: metrics.dailyActivity.map((row) => [
      row.date,
      formatNumber(row.total),
      formatters.time(row.firstAt),
      formatters.time(row.lastAt),
      formatNumber(row.byNewStatus.closed ?? 0),
      formatNumber(row.byNewStatus.lost ?? 0),
      formatNumber(row.byNewStatus.call_denied ?? 0),
      formatNumber(row.byNewStatus.follow_up ?? 0),
      formatNumber(row.byNewStatus.interested ?? 0),
      formatNumber(row.byNewStatus.assigned ?? 0),
      formatNumber(row.byNewStatus.new ?? 0),
    ]),
    emptyMessage: "No status updates recorded, so there is no daily activity to show.",
  });

  writer.sectionTitle("Status Change Audit Trail");
  writer.caption(
    `${formatNumber(agent.statusChanges.length)} change${agent.statusChanges.length === 1 ? "" : "s"} in ` +
      "chronological order, exactly as written to the lead status change log.",
  );
  writer.table({
    columns: [
      { label: "#", width: 36, align: "right" },
      { label: "Timestamp", width: 124 },
      { label: "Lead", width: 200 },
      { label: "From", width: 72 },
      { label: "To", width: 72 },
      { label: "Change Note", width: 220 },
    ],
    rowHeight: 12.5,
    fontSize: 7.5,
    rows: agent.statusChanges.map((change, changeIndex) => [
      String(changeIndex + 1),
      formatters.stamp(change.created_at),
      data.leadNameById[change.lead_id] ?? change.lead_id,
      statusLabel(change.previous_status),
      statusLabel(change.new_status),
      change.change_note?.trim() || "—",
    ]),
    emptyMessage: "No status changes recorded for this agent.",
  });

  writer.sectionTitle("Follow-up Tasks");
  writer.table({
    columns: [
      { label: "#", width: 30, align: "right" },
      { label: "Title", width: 150 },
      { label: "Type", width: 60 },
      { label: "Lead", width: 130 },
      { label: "Scheduled", width: 118 },
      { label: "Due", width: 118 },
      { label: "Status", width: 56 },
      { label: "Completed At", width: 118 },
    ],
    rowHeight: 12.5,
    fontSize: 7.5,
    rows: agent.followUpTasks.map((task, taskIndex) => [
      String(taskIndex + 1),
      task.title,
      statusLabel(task.task_type),
      data.leadNameById[task.lead_id] ?? task.lead_id,
      formatters.stamp(task.scheduled_for),
      formatters.stamp(task.due_at),
      statusLabel(task.status),
      formatters.stamp(task.completed_at),
    ]),
    emptyMessage: "No follow-up tasks are assigned to this agent.",
  });

  writer.sectionTitle("Logged Activities (Calls, Notes, Messages)");
  writer.table({
    columns: [
      { label: "#", width: 30, align: "right" },
      { label: "Timestamp", width: 124 },
      { label: "Lead", width: 170 },
      { label: "Type", width: 64 },
      { label: "Content", width: 350 },
    ],
    rowHeight: 12.5,
    fontSize: 7.5,
    rows: agent.activities.map((activity, activityIndex) => [
      String(activityIndex + 1),
      formatters.stamp(activity.created_at),
      data.leadNameById[activity.lead_id] ?? activity.lead_id,
      statusLabel(activity.activity_type),
      activity.content,
    ]),
    emptyMessage: "No call, note or message activity has been logged by this agent.",
  });

  writer.sectionTitle("Lead Assignment Events Received");
  writer.table({
    columns: [
      { label: "#", width: 30, align: "right" },
      { label: "Timestamp", width: 124 },
      { label: "Lead", width: 170 },
      { label: "Method", width: 74 },
      { label: "Previous Agent", width: 130 },
      { label: "Assigned By", width: 130 },
      { label: "Note", width: 130 },
    ],
    rowHeight: 12.5,
    fontSize: 7.5,
    rows: agent.assignmentLogs.map((log, logIndex) => [
      String(logIndex + 1),
      formatters.stamp(log.created_at),
      data.leadNameById[log.lead_id] ?? log.lead_id,
      statusLabel(log.method),
      log.previous_agent_id ? data.actorLabels[log.previous_agent_id] ?? log.previous_agent_id : "—",
      data.actorLabels[log.assigned_by] ?? log.assigned_by,
      log.notes?.trim() || "—",
    ]),
    emptyMessage:
      "No rows in the lead assignment log for this agent. Leads that arrived through bulk import or direct assignment on create do not write an assignment log row.",
  });

  writer.sectionTitle("Notifications Delivered");
  writer.table({
    columns: [
      { label: "#", width: 30, align: "right" },
      { label: "Sent At", width: 124 },
      { label: "Title", width: 170 },
      { label: "Message", width: 250 },
      { label: "Type", width: 60 },
      { label: "Read", width: 40 },
      { label: "Read At", width: 118 },
    ],
    rowHeight: 12.5,
    fontSize: 7.5,
    rows: agent.notifications.map((notification, notificationIndex) => [
      String(notificationIndex + 1),
      formatters.stamp(notification.created_at),
      notification.title,
      notification.message,
      statusLabel(notification.notification_type),
      notification.is_read ? "Yes" : "No",
      formatters.stamp(notification.read_at),
    ]),
    emptyMessage: "No notifications recorded for this agent.",
  });

  if (data.filters.includeLeadRegister) {
    writer.sectionTitle("Complete Assigned-Lead Register");
    writer.caption(
      `Every one of the ${formatNumber(agent.leads.length)} leads currently assigned to this agent, oldest first, ` +
        "with the timestamp the lead record was created and the timestamp it was last modified.",
    );
    writer.table({
      columns: [
        { label: "#", width: 34, align: "right" },
        { label: "Lead Name", width: 150 },
        { label: "Phone", width: 86 },
        { label: "Email", width: 118 },
        { label: "Source", width: 96 },
        { label: "Status", width: 56 },
        { label: "Created", width: 102 },
        { label: "Last Updated", width: 102 },
      ],
      rowHeight: 10.5,
      fontSize: 7,
      rows: agent.leads.map((lead, leadIndex) => [
        String(leadIndex + 1),
        lead.full_name,
        lead.phone?.trim() || "—",
        lead.email?.trim() || "—",
        lead.source,
        statusLabel(lead.status),
        formatters.stamp(lead.created_at),
        formatters.stamp(lead.updated_at),
      ]),
      emptyMessage: "No leads are currently assigned to this agent.",
    });
  }
}

export function buildAgentReportFilename(data: AgentReportData) {
  const datePart = data.generatedAt.slice(0, 10);
  const scope = data.agents.length === 1
    ? data.agents[0].profile.email.split("@")[0].replace(/[^a-z0-9]+/gi, "-").toLowerCase()
    : `${data.agents.length}-agents`;
  const detail = data.filters.includeLeadRegister ? "full" : "summary";
  return `agent-performance-report-${scope}-${detail}-${datePart}.pdf`;
}

export async function buildAgentReportPdf(data: AgentReportData): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const { font, fontBold } = await createBrandedPdfFonts(pdfDoc);
  const logo = await embedBrandLogo(pdfDoc);
  const formatters = createFormatters(data.timezone);

  pdfDoc.setTitle("Agent Performance & Activity Report");
  pdfDoc.setSubject(`${data.companyName} CRM agent audit report`);
  pdfDoc.setProducer(`${data.companyName} CRM`);
  pdfDoc.setCreationDate(new Date(data.generatedAt));

  const writer = new ReportWriter(pdfDoc, font, fontBold, logo, "Agent Performance & Activity Report");

  const metricsByAgent = new Map(
    data.agents.map((agent) => [agent.profile.id, computeAgentMetrics(agent, data.timezone)]),
  );

  overviewSection(writer, data, metricsByAgent, formatters);

  data.agents.forEach((agent, index) => {
    agentSection(
      writer,
      data,
      agent,
      metricsByAgent.get(agent.profile.id)!,
      formatters,
      index,
      data.agents.length,
    );
  });

  writer.stampFooters(
    `${data.companyName} CRM - generated ${formatters.stamp(data.generatedAt)} (${data.timezone}) - internal record`,
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
