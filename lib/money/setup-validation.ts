// Checks for the "When is your next payday?" screen (Set up your money).

import { addDays, isIsoDate } from "@/lib/dates";

export const PAY_FREQUENCIES = [
  { value: "weekly", label: "Every week" },
  { value: "every_2_weeks", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
] as const;

export type PayFrequency = (typeof PAY_FREQUENCIES)[number]["value"];

/** Paydays more than a year away are almost surely a typo. */
const MAX_DAYS_AHEAD = 366;

export function checkNextPayday(raw: FormDataEntryValue | null, today: string): string | undefined {
  if (typeof raw !== "string" || raw === "") {
    return "Please pick your next payday, or tap Skip for now.";
  }
  if (!isIsoDate(raw)) return "That date doesn't look right. Pick it again.";
  if (raw < today) return "Pick today or a day after. Your next payday hasn't happened yet.";
  if (raw > addDays(today, MAX_DAYS_AHEAD)) return "Pick a day within the next year.";
  return undefined;
}

export function isPayFrequency(raw: FormDataEntryValue | null): raw is PayFrequency {
  return PAY_FREQUENCIES.some((option) => option.value === raw);
}
