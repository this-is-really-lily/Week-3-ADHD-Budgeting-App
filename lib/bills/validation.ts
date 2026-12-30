// Checks what people type for a bill (T5). Used on the server.

import { addDays, isIsoDate, repeatDate, type Repeats } from "@/lib/dates";
import { MONEY_MESSAGES, parseDollarsToCents } from "@/lib/money/parse";
import { tidyName } from "@/lib/names";

/** The boxes on the form, exactly as typed. */
export type BillValues = { name: string; amount: string; repeats: string; dueOn: string };

/** The same things, checked and ready to save. */
export type CheckedBill = { name: string; amountCents: number; repeats: Repeats; dueOn: string };

export type BillErrors = Partial<Record<keyof BillValues, string>>;

export const MAX_BILL_NAME = 100;
const MAX_DAYS_AHEAD = 366;

export const REPEATS_LABELS: Record<Repeats, string> = {
  weekly: "Weekly",
  every_2_weeks: "Every 2 weeks",
  monthly: "Monthly",
  yearly: "Yearly",
};

export function isRepeats(value: string): value is Repeats {
  return Object.hasOwn(REPEATS_LABELS, value);
}

export function latestDueDate(today: string): string {
  return addDays(today, MAX_DAYS_AHEAD);
}

export function readBillForm(formData: FormData): BillValues {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return { name: read("name"), amount: read("amount"), repeats: read("repeats"), dueOn: read("dueOn") };
}

/**
 * savedDate is the date the bill already has. It's always allowed, so an old
 * unpaid bill can still be edited.
 */
export function checkBill(
  values: BillValues,
  today: string,
  savedDate?: string,
): { ok: true; checked: CheckedBill } | { ok: false; errors: BillErrors } {
  const errors: BillErrors = {};
  const { repeats, dueOn } = values;

  const name = tidyName(values.name);
  if (name === "") errors.name = "Type the bill's name, like Rent.";
  else if (name.length > MAX_BILL_NAME) {
    errors.name = `That's a bit long. Keep it to ${MAX_BILL_NAME} letters or fewer.`;
  }

  const amount = parseDollarsToCents(values.amount);
  if (!amount.ok) {
    errors.amount = amount.error === MONEY_MESSAGES.empty ? "Type an amount, like 45.00." : amount.error;
  } else if (amount.cents <= 0) {
    errors.amount = "Type an amount above 0.";
  }

  if (!isRepeats(repeats)) errors.repeats = "Pick how often it repeats.";

  const dateError =
    dueOn === savedDate ? undefined : checkDueDate(dueOn, isRepeats(repeats) ? repeats : "monthly", today);
  if (dateError) errors.dueOn = dateError;

  if (Object.keys(errors).length > 0 || !amount.ok || !isRepeats(repeats)) return { ok: false, errors };
  return { ok: true, checked: { name, amountCents: amount.cents, repeats, dueOn } };
}

function checkDueDate(date: string, repeats: Repeats, today: string): string | undefined {
  if (date === "") return "Pick the next day it's due.";
  if (!isIsoDate(date)) return "That date doesn't look right. Pick it again.";
  if (date > latestDueDate(today)) return "Pick a day within the next year.";
  // One missed date is a late bill. More than one is probably an old date, and
  // each missed date would come out of safe-to-spend.
  if (repeatDate(date, repeats, 1) <= today) return "That was a while ago. Pick the next day it's due.";
  return undefined;
}
