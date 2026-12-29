// The short notes shown on the Transactions list after a change. The address
// only carries a code like "?note=added", never names or amounts.

import { TRANSACTIONS_PATH } from "@/lib/auth/routes";

export const TRANSACTION_NOTES = {
  added: "Added to your list.",
  "added-bill-paid": "Added, and the bill is marked as paid.",
  "not-twice": "Got it. We didn't add it twice.",
  saved: "Saved.",
  "saved-bill-paid": "Saved, and the bill is marked as paid.",
  "saved-bill-unpaid": "Saved. The bill this used to pay is now marked as not paid.",
  "category-not-remembered":
    "Saved. We couldn't remember that category for next time, but this entry is right.",
  deleted: "Deleted.",
  "deleted-bill-unpaid": "Deleted, and the bill is marked as not paid.",
} as const;

export type TransactionNote = keyof typeof TRANSACTION_NOTES;

export function listPathWithNote(note: TransactionNote): string {
  return `${TRANSACTIONS_PATH}?note=${note}`;
}

/** The words for a note, or null if the address has something else in it. */
export function readNote(value: unknown): string | null {
  return typeof value === "string" && Object.hasOwn(TRANSACTION_NOTES, value)
    ? TRANSACTION_NOTES[value as TransactionNote]
    : null;
}
