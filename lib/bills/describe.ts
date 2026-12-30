// Plain words for when a bill is due.

import { formatDate } from "@/lib/dates";
import { nextUnpaidDate, type MatchableBill } from "./match";

/** Like "Wed, Dec 30". Adds the year when it isn't this one. */
export function describeDueDate(date: string, today: string): string {
  const year = date.slice(0, 4);
  return year === today.slice(0, 4) ? formatDate(date) : `${formatDate(date)}, ${year}`;
}

export function describeDue(
  bill: Pick<MatchableBill, "dueOn" | "repeats" | "dueDay" | "isPaid">,
  today: string,
): string {
  const next = nextUnpaidDate(bill);
  const date = describeDueDate(next, today);
  if (next < today) return `Was due ${date}`;
  const when = next === today ? "today" : date;
  return bill.isPaid ? `Paid. Next due ${when}` : `Due ${when}`;
}
