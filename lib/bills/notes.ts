// The short notes shown on the Bills list after a change. The address only
// carries a code and the bill's id, never names or amounts.

import { BILLS_PATH } from "@/lib/auth/routes";

export const BILL_NOTES = {
  added: "Added. We'll set money aside for it.",
  confirmed: "Got it. We'll set money aside for it.",
  saved: "Saved.",
  "not-a-bill": "Got it. We won't count it as a bill.",
  undone: "Undone. It's back.",
  deleted: "Deleted.",
  already: "That one is already sorted.",
} as const;

export type BillNote = keyof typeof BILL_NOTES;

export function billsPathWithNote(note: BillNote, billId?: string): string {
  return `${BILLS_PATH}?note=${note}${billId ? `&bill=${encodeURIComponent(billId)}` : ""}`;
}

export function isBillNote(value: unknown): value is BillNote {
  return typeof value === "string" && Object.hasOwn(BILL_NOTES, value);
}
