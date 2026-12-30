// The safe-to-spend math (task 1.2.1). No screens and no database here: it
// takes saved rows in and gives the number back, with every step it used, so
// it's easy to test and "How is this worked out?" can show the same steps.
// The rules are in docs/architecture.md, "Safe-to-spend number".

import { daysBetween, repeatDate, type Repeats } from "@/lib/dates";
import { isSameName } from "@/lib/names";

export type PayFrequency = "weekly" | "every_2_weeks" | "monthly";

export type MoneySetup = {
  balanceCents: number | null;
  balanceAsOf: string | null;
  /** The exact moment the balance was typed. */
  balanceSetAt: string | null;
  nextPayday: string | null;
  payFrequency: PayFrequency | null;
  savingsCents: number;
  isSample: boolean;
};

export type Transaction = {
  happenedOn: string;
  addedAt: string;
  amountCents: number;
  description: string;
  direction: "in" | "out";
};

export type Bill = {
  name: string;
  amountCents: number;
  dueOn: string;
  repeats: Repeats;
  /** Its usual day of the month, like 31. Null means the day in dueOn. */
  dueDay: number | null;
  isConfirmed: boolean;
  isPaid: boolean;
  isDismissed: boolean;
};

export type Subscription = {
  name: string;
  amountCents: number;
  nextChargeOn: string;
  chargesEvery: Repeats;
  isDismissed: boolean;
};

export type SafeToSpendInput = {
  today: string;
  setup: MoneySetup | null;
  transactions: Transaction[];
  bills: Bill[];
  subscriptions: Subscription[];
};

export type UpcomingCharge = {
  kind: "bill" | "subscription";
  name: string;
  amountCents: number;
  date: string;
  /** The date has passed, but it's still being set aside. */
  isOverdue: boolean;
};

export type SafeToSpend =
  | {
      status: "ready";
      /**
       * The REAL amounts, which can be below zero. Screens show $0.00 instead
       * (see display.ts), but the "slip" rule (5.1) needs the real one.
       */
      untilPaydayCents: number;
      perDayCents: number;
      steps: {
        balanceCents: number;
        balanceAsOf: string;
        moneyInCents: number;
        moneyOutCents: number;
        availableCents: number;
        charges: UpcomingCharge[];
        savingsCents: number;
        payday: string;
        daysLeft: number;
      };
    }
  | { status: "unsure"; reason: "no_balance" | "no_payday" }
  | { status: "unsure"; reason: "payday_passed"; payday: string };

/** Same name and this close together = the same payment (open question 1). */
const SAME_PAYMENT_DAYS = 3;

export function calculateSafeToSpend(input: SafeToSpendInput): SafeToSpend {
  const { today, setup } = input;
  if (!setup || setup.balanceCents === null || setup.balanceAsOf === null) {
    return { status: "unsure", reason: "no_balance" };
  }
  if (setup.nextPayday === null || setup.payFrequency === null) {
    return { status: "unsure", reason: "no_payday" };
  }

  const { previous, next: payday } = findPaydays(setup.nextPayday, setup.payFrequency, today);
  // A payday came after the balance was typed, so the pay isn't in it.
  if (previous !== null && setup.balanceAsOf < previous) {
    return { status: "unsure", reason: "payday_passed", payday: previous };
  }

  const balance = { cents: setup.balanceCents, asOf: setup.balanceAsOf, setAt: setup.balanceSetAt };
  const counted = input.transactions.filter((t) => isAfterBalance(t, balance, today));
  const moneyInCents = sum(counted.filter((t) => t.direction === "in"));
  const moneyOutCents = sum(counted.filter((t) => t.direction === "out"));
  const availableCents = balance.cents + moneyInCents - moneyOutCents;

  const charges = findCharges(input, payday, balance.asOf);
  const untilPaydayCents = availableCents - sum(charges) - setup.savingsCents;
  // Payday today or tomorrow = 1 day left, so both views show the same number.
  const daysLeft = Math.max(1, daysBetween(today, payday));

  return {
    status: "ready",
    untilPaydayCents,
    // Rounded down to the cent, so it never shows more than is safe.
    perDayCents: Math.floor(untilPaydayCents / daysLeft),
    steps: {
      balanceCents: balance.cents,
      balanceAsOf: balance.asOf,
      moneyInCents,
      moneyOutCents,
      availableCents,
      charges,
      savingsCents: setup.savingsCents,
      payday,
      daysLeft,
    },
  };
}

/** The next payday (today counts), and the latest one already gone, if any. */
function findPaydays(saved: string, frequency: PayFrequency, today: string) {
  let count = 0;
  let previous: string | null = null;
  let next = saved;
  while (next < today) {
    previous = next;
    count += 1;
    next = repeatDate(saved, frequency, count);
  }
  return { previous, next };
}

/**
 * Is this transaction missing from the typed balance? Yes if it happened on a
 * later day, or on the same day but was added after the balance was typed.
 * Older ones are already in the balance. Future ones haven't happened yet.
 */
function isAfterBalance(
  transaction: Transaction,
  balance: { asOf: string; setAt: string | null },
  today: string,
): boolean {
  if (transaction.happenedOn > today) return false;
  if (transaction.happenedOn !== balance.asOf) return transaction.happenedOn > balance.asOf;
  return balance.setAt !== null && Date.parse(transaction.addedAt) > Date.parse(balance.setAt);
}

/** Every bill and subscription charge to set money aside for, by date. */
function findCharges(
  { today, transactions, bills, subscriptions }: SafeToSpendInput,
  payday: string,
  balanceAsOf: string,
): UpcomingCharge[] {
  const isBeforePayday = (date: string) => date < payday || date <= today;
  const datesFor = (first: string, repeats: Repeats, dueDay?: number | null) => {
    const dates: string[] = [];
    for (let count = 0, date = first; isBeforePayday(date); date = repeatDate(first, repeats, count, dueDay)) {
      dates.push(date);
      count += 1;
    }
    return dates;
  };

  // Bills: an unpaid one stays until it's marked paid or dismissed, even when
  // it's overdue and even after a new balance (decided Dec 21, 2026).
  const billDates = bills
    .filter((bill) => bill.isConfirmed && !bill.isDismissed)
    .flatMap((bill) =>
      datesFor(bill.dueOn, bill.repeats, bill.dueDay).map((date) => ({
        bill,
        date,
        isPaid: bill.isPaid && date === bill.dueOn,
      })),
    );
  const billCharges = billDates
    .filter(({ isPaid }) => !isPaid)
    .map(({ bill, date }) => toCharge("bill", bill.name, bill.amountCents, date, today));

  // Subscriptions charge by themselves and have no "Paid" button. So a passed
  // charge counts until it's in the balance or typed in as a transaction. One
  // that's also in the bills list is skipped, so it's never counted twice.
  const alreadyCovered = [
    ...billDates.map(({ bill, date }) => ({ name: bill.name, date })),
    ...transactions
      .filter((t) => t.direction === "out")
      .map((t) => ({ name: t.description, date: t.happenedOn })),
  ];
  const subscriptionCharges = subscriptions
    .filter((subscription) => !subscription.isDismissed)
    .flatMap((subscription) =>
      datesFor(subscription.nextChargeOn, subscription.chargesEvery)
        .filter((date) => date >= balanceAsOf)
        .filter((date) => !alreadyCovered.some((other) => isSamePayment(other, subscription.name, date)))
        .map((date) => toCharge("subscription", subscription.name, subscription.amountCents, date, today)),
    );

  return [...billCharges, ...subscriptionCharges].sort((a, b) => a.date.localeCompare(b.date));
}

function toCharge(
  kind: UpcomingCharge["kind"],
  name: string,
  amountCents: number,
  date: string,
  today: string,
): UpcomingCharge {
  return { kind, name, amountCents, date, isOverdue: date < today };
}

function isSamePayment(other: { name: string; date: string }, name: string, date: string): boolean {
  return (
    isSameName(other.name, name) &&
    Math.abs(daysBetween(other.date, date)) <= SAME_PAYMENT_DAYS
  );
}

function sum(rows: { amountCents: number }[]): number {
  return rows.reduce((total, row) => total + row.amountCents, 0);
}
