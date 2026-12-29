// Sorts the list into days or categories. The entries come in newest first and
// stay that way inside each group.

import { CATEGORIES } from "@/lib/categories/rules";
import { addDays, formatDate } from "@/lib/dates";
import type { SavedTransaction } from "./store";

export type TransactionGroup = { title: string; entries: SavedTransaction[] };

/** "Today", "Yesterday", "Sun, Dec 20", or "Sat, Dec 20, 2025". */
export function describeDay(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  const year = date.slice(0, 4);
  return year === today.slice(0, 4) ? formatDate(date) : `${formatDate(date)}, ${year}`;
}

export function groupByDay(entries: SavedTransaction[], today: string): TransactionGroup[] {
  return group(entries, (entry) => describeDay(entry.happenedOn, today));
}

/** In the same order as the category list, skipping empty ones. */
export function groupByCategory(entries: SavedTransaction[]): TransactionGroup[] {
  const order: readonly string[] = CATEGORIES;
  const place = (title: string) => (order.includes(title) ? order.indexOf(title) : order.length);
  return group(entries, (entry) => entry.category).sort((a, b) => place(a.title) - place(b.title));
}

function group(entries: SavedTransaction[], titleOf: (entry: SavedTransaction) => string) {
  const groups = new Map<string, SavedTransaction[]>();
  for (const entry of entries) {
    const title = titleOf(entry);
    groups.set(title, [...(groups.get(title) ?? []), entry]);
  }
  return [...groups].map(([title, grouped]) => ({ title, entries: grouped }));
}
