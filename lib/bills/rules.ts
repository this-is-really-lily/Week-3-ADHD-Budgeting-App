// The settings for finding repeat bills (T12, open question 1). To change what
// the app finds, edit this file and run the tests in tests/bill-finding.test.ts.

import type { Category } from "@/lib/categories/rules";
import type { Repeats } from "@/lib/dates";

/**
 * How many times a payment must show up, for each kind of repeat. Short repeats
 * need more, so two coffees a week apart aren't a bill (decided Dec 30, 2026).
 */
export const MIN_PAYMENTS: Record<Repeats, number> = {
  weekly: 3,
  every_2_weeks: 3,
  monthly: 2,
  yearly: 2,
};

/** How many days early or late a payment can be and still fit the pattern. */
export const MAX_DAYS_OFF = 3;

/** How different the amounts can be: 0.1 means within 10% of each other. */
export const MAX_AMOUNT_DIFFERENCE = 0.1;

/**
 * Payments in these categories are never found as bills. Subscriptions have
 * their own screen, and the rest are everyday spending that often repeats
 * (decided Dec 30, 2026). People can still add any of them by hand.
 */
export const NOT_BILLS_CATEGORIES: readonly Category[] = [
  "Subscriptions",
  "Groceries",
  "Eating out",
  "Shopping",
  "Fun",
];
