/** Calendar date helpers that avoid UTC off-by-one (selecting 8 showing as 7). */

export function todayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseCalendarDate(value: string) {
  const datePart = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day);
}

export function formatDisplayDate(value: string | null | undefined) {
  if (!value) return "—";
  const local = parseCalendarDate(value);
  if (!local) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? value : fallback.toLocaleDateString();
  }
  return local.toLocaleDateString();
}

export function formatCalendarDate(
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions,
  locale = "en-GB",
) {
  if (!value) return "—";
  const local = parseCalendarDate(value);
  if (!local) return value;
  return local.toLocaleDateString(locale, options);
}
