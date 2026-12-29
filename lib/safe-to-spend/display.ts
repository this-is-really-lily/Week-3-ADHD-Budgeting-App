// How the number is shown. The math (calculate.ts) keeps the real amount.

import { formatCents } from "@/lib/money/format";

export const SAFE_TO_SPEND_VIEWS = [
  { value: "per_day", label: "Per day" },
  { value: "until_payday", label: "Until payday" },
] as const;

export type SafeToSpendView = (typeof SAFE_TO_SPEND_VIEWS)[number]["value"];

export function isSafeToSpendView(value: unknown): value is SafeToSpendView {
  return SAFE_TO_SPEND_VIEWS.some((view) => view.value === value);
}

/** Never shows a number below zero: "safe to spend" stops at $0.00. */
export function displaySafeAmount(realCents: number): string {
  return formatCents(Math.max(0, realCents));
}

/** The calm line for when there's less than nothing left over, or null. */
export function describeShortfall(untilPaydayCents: number, hasBillsOrSavings = true): string | null {
  if (untilPaydayCents >= 0) return null;
  if (!hasBillsOrSavings) {
    return `Your account is ${formatCents(-untilPaydayCents)} below zero right now. That happens.`;
  }
  return `Your bills and savings need ${formatCents(-untilPaydayCents)} more than you have right now. That happens.`;
}

/** "9 days left", "1 day left", or "Payday is today". */
export function describeDaysLeft(daysLeft: number, isPaydayToday: boolean): string {
  if (isPaydayToday) return "Payday is today";
  return daysLeft === 1 ? "1 day left" : `${daysLeft} days left`;
}
