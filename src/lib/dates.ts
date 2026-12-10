/**
 * Calendar date helpers that avoid the UTC off-by-one (selecting 8 showing as 7).
 *
 * A date-only value such as "2026-12-08" must never go through `new Date(value)`
 * and then be formatted in the server's time zone: `new Date("2026-12-08")` is
 * midnight UTC, which is still the 7th on a server west of UTC (most cPanel
 * hosts). These helpers treat date-only values as plain calendar dates, and use
 * Pakistan time for "today" and for timestamps, whatever the server's zone is.
 */

export const BUSINESS_TIME_ZONE = "Asia/Karachi";
export const DISPLAY_DATE_LOCALE = "en-GB";

/** Today's date as YYYY-MM-DD in the business time zone (Pakistan by default). */
export function todayIsoDate(timeZone: string = BUSINESS_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Current month as YYYY-MM in the business time zone. */
export function currentIsoMonth(timeZone: string = BUSINESS_TIME_ZONE) {
  return todayIsoDate(timeZone).slice(0, 7);
}

function parseCalendarDate(value: string) {
  const datePart = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return null;
  }
  // A full timestamp (with a time part) is a real instant, not a calendar date.
  if (value.length > 10 && /[T ]\d{2}:\d{2}/.test(value)) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Build at UTC midnight and always format with timeZone UTC: same day everywhere.
  return new Date(Date.UTC(year, month - 1, day));
}

/** Format a date-only value (YYYY-MM-DD) or a timestamp for display, e.g. 08/12/2026. */
export function formatDisplayDate(value: string | null | undefined) {
  return formatCalendarDate(value);
}

export function formatCalendarDate(
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions,
  locale = DISPLAY_DATE_LOCALE,
) {
  if (!value) return "—";
  const calendar = parseCalendarDate(value);
  if (calendar) {
    return calendar.toLocaleDateString(locale, { ...options, timeZone: "UTC" });
  }
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  return instant.toLocaleDateString(locale, { ...options, timeZone: BUSINESS_TIME_ZONE });
}

/** Format a timestamp as date and time in the business time zone. */
export function formatDisplayDateTime(
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions,
  locale = DISPLAY_DATE_LOCALE,
) {
  if (!value) return "—";
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  return instant.toLocaleString(locale, { ...options, timeZone: BUSINESS_TIME_ZONE });
}
