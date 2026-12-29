// Checks what people type for a transaction (T5). Used on the server.

import { isCategory } from "@/lib/categories/suggest";
import type { Category } from "@/lib/categories/rules";
import { addDays, isIsoDate } from "@/lib/dates";
import { MONEY_MESSAGES, parseDollarsToCents } from "@/lib/money/parse";
import { tidyName } from "@/lib/names";

export type Direction = "in" | "out";

/** The boxes on the form, exactly as typed. */
export type TransactionValues = {
  direction: string;
  amount: string;
  description: string;
  category: string;
  happenedOn: string;
};

/** The same things, checked and ready to save. */
export type CheckedTransaction = {
  direction: Direction;
  amountCents: number;
  description: string;
  category: Category;
  happenedOn: string;
};

export type TransactionErrors = Partial<Record<keyof TransactionValues, string>>;

export const MAX_DESCRIPTION = 200;
/** Entries can go back one year (decided Dec 28, 2026). */
const MAX_DAYS_BACK = 366;

export function earliestDate(today: string): string {
  return addDays(today, -MAX_DAYS_BACK);
}

export function readTransactionForm(formData: FormData): TransactionValues {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    direction: read("direction"),
    amount: read("amount"),
    description: read("description"),
    category: read("category"),
    happenedOn: read("happenedOn"),
  };
}

/**
 * savedDate is the date an edited entry already has. It's always allowed, so
 * old entries can still be fixed.
 */
export function checkTransaction(
  values: TransactionValues,
  today: string,
  savedDate?: string,
): { ok: true; checked: CheckedTransaction } | { ok: false; errors: TransactionErrors } {
  const errors: TransactionErrors = {};
  const { direction, category, happenedOn } = values;

  const amount = parseDollarsToCents(values.amount);
  if (!amount.ok) {
    errors.amount =
      amount.error === MONEY_MESSAGES.empty ? "Type an amount, like 12.50." : amount.error;
  } else if (amount.cents <= 0) {
    errors.amount = "Type an amount above 0. Use Money out or Money in to say which way it went.";
  }

  const description = tidyName(values.description);
  if (description === "") {
    errors.description = "Type what it was for, like Pizza Palace.";
  } else if (description.length > MAX_DESCRIPTION) {
    errors.description = `That's a bit long. Keep it to ${MAX_DESCRIPTION} letters or fewer.`;
  }

  if (direction !== "in" && direction !== "out") errors.direction = "Pick Money out or Money in.";
  if (!isCategory(category)) errors.category = "Pick a category.";

  const dateError = happenedOn === savedDate ? undefined : checkDate(happenedOn, today);
  if (dateError) errors.happenedOn = dateError;

  if (
    Object.keys(errors).length > 0 ||
    !amount.ok ||
    !isCategory(category) ||
    (direction !== "in" && direction !== "out")
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    checked: { direction, amountCents: amount.cents, description, category, happenedOn },
  };
}

function checkDate(date: string, today: string): string | undefined {
  if (date === "") return "Pick the day it happened.";
  if (!isIsoDate(date)) return "That date doesn't look right. Pick it again.";
  if (date > today) return "Pick today or an earlier day.";
  if (date < earliestDate(today)) return "Pick a day within the last year.";
  return undefined;
}
