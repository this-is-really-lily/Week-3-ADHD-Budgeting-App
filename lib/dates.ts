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
