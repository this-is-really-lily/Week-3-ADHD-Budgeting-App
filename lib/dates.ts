// Calendar days as plain "YYYY-MM-DD" text, the same format the database uses
// for date columns. "Today" always depends on the person's time zone
// (docs/architecture.md, "Dates and time zone").

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date where the person lives, like "2026-12-11". */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  try {
    return formatDay(now, timeZone);
  } catch {
    // An unknown time zone shouldn't break the app; fall back to UTC.
    return formatDay(now, "UTC");
  }
}

function formatDay(moment: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Moves a date forward (positive) or back (negative) by whole days. */
export function addDays(date: string, days: number): string {
  const moment = new Date(`${date}T00:00:00Z`);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}

/** True for a real calendar date like "2026-12-11" (not "2026-02-30"). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const moment = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(moment.getTime()) && moment.toISOString().slice(0, 10) === value;
}

/** Whole days from one date to another. Negative if "to" is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The day of the month, like 31 for "2026-12-31". */
export function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

/**
 * The same day some months later. If that month is too short, it uses the
 * month's last day: one month after Jan 31 is Feb 28 (or 29). "day" is the
 * usual day, if it isn't the date's own: Feb 28 with a usual day of 31 goes to
 * Mar 31.
 */
export function addMonths(date: string, months: number, day = dayOfMonth(date)): string {
  const [year, month] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export type Repeats = "weekly" | "every_2_weeks" | "monthly" | "yearly";

/**
 * The date after "count" repeats, always counted from the first date. dueDay is
 * the usual day of the month, for monthly and yearly repeats.
 */
export function repeatDate(first: string, repeats: Repeats, count: number, dueDay?: number | null): string {
  switch (repeats) {
    case "weekly":
      return addDays(first, 7 * count);
    case "every_2_weeks":
      return addDays(first, 14 * count);
    case "monthly":
      return addMonths(first, count, dueDay ?? undefined);
    case "yearly":
      return addMonths(first, 12 * count, dueDay ?? undefined);
  }
}

/** A date for people to read, like "Sun, Dec 20". */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}
