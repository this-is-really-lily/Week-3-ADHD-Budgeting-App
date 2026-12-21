import type { SampleCounts } from "./store";

/** "The sample has 13 transactions, 3 bills, …" in plain words. */
export function describeSampleCounts(counts: SampleCounts): string {
  const parts = [
    plural(counts.transactions, "transaction"),
    plural(counts.bills, "bill"),
    plural(counts.subscriptions, "subscription"),
    plural(counts.wishlistItems, "wishlist item"),
  ].filter((part): part is string => part !== null);

  if (parts.length === 0) return "The sample has a starting balance and payday, so you can try every screen.";
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;
  return `The sample has ${list}, so you can try every screen.`;
}

function plural(count: number, word: string): string | null {
  if (count === 0) return null;
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
