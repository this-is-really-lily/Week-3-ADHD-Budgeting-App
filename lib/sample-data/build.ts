// The made-up sample data every new person starts with (ADR-0002).
// All names are invented (CLAUDE.md rule 6). Every date counts from the
// person's "today", so the data always looks fresh. Every row is marked
// is_sample = true, so "Clear sample data" removes exactly these rows.
//
// Roughly: $1,240 in the account, payday in 9 days, a phone bill and a free
// trial due in 2 days, and headphones whose 3-day wait is over.

import { addDays, dayOfMonth } from "@/lib/dates";

type Repeats = "weekly" | "every_2_weeks" | "monthly" | "yearly";

export type SampleMoneySetup = {
  balance_today_cents: number;
  balance_as_of: string;
  next_payday: string;
  pay_frequency: "every_2_weeks";
  savings_per_period_cents: number;
  is_sample: true;
};

export type SampleTransaction = {
  happened_on: string;
  amount_cents: number;
  description: string;
  category: string;
  direction: "in" | "out";
  is_sample: true;
};

export type SampleBill = {
  name: string;
  amount_cents: number;
  due_on: string;
  repeats: Repeats;
  due_day: number;
  found_name: string;
  is_confirmed: true;
  is_added_by_hand: false;
  is_sample: true;
};

export type SampleSubscription = {
  name: string;
  amount_cents: number;
  charges_every: Repeats;
  next_charge_on: string;
  trial_ends_on: string | null;
  cancel_note: string;
  is_added_by_hand: false;
  is_sample: true;
};

export type SampleWishlistItem = {
  name: string;
  price_cents: number;
  waiting_days: 1 | 3 | 7;
  added_on: string;
  is_decided: false;
  is_sample: true;
};

export type SampleData = {
  moneySetup: SampleMoneySetup;
  transactions: SampleTransaction[];
  bills: SampleBill[];
  subscriptions: SampleSubscription[];
  wishlistItems: SampleWishlistItem[];
};

// [days from today, amount in cents, description, category, in or out]
const TRANSACTIONS: [number, number, string, string, "in" | "out"][] = [
  [-1, 625, "Corner Café", "Eating out", "out"],
  [-2, 1549, "Streamflix", "Subscriptions", "out"],
  [-3, 95000, "Maple Court Apartments", "Rent", "out"],
  [-4, 6420, "Green Basket Market", "Groceries", "out"],
  [-5, 185000, "Brightside Studio paycheck", "Income", "in"],
  [-6, 2350, "Pizza Palace", "Eating out", "out"],
  [-10, 4000, "Metro card", "Transport", "out"],
  [-18, 8425, "City Power & Light", "Utilities", "out"],
  [-19, 185000, "Brightside Studio paycheck", "Income", "in"],
  [-28, 4500, "Hello Mobile", "Phone", "out"],
  [-32, 1549, "Streamflix", "Subscriptions", "out"],
  [-33, 95000, "Maple Court Apartments", "Rent", "out"],
  [-48, 7810, "City Power & Light", "Utilities", "out"],
];

/** Builds the sample data for someone whose "today" is the given date. */
export function buildSampleData(today: string): SampleData {
  const day = (offset: number) => addDays(today, offset);

  return {
    moneySetup: {
      balance_today_cents: 124000,
      balance_as_of: today,
      next_payday: day(9),
      pay_frequency: "every_2_weeks",
      savings_per_period_cents: 5000,
      is_sample: true,
    },
    transactions: TRANSACTIONS.map(([offset, amount, description, category, direction]) => ({
      happened_on: day(offset),
      amount_cents: amount,
      description,
      category,
      direction,
      is_sample: true,
    })),
    bills: [
      bill("Hello Mobile", 4500, day(2)),
      bill("City Power & Light", 8000, day(12)),
      bill("Maple Court Apartments", 95000, day(27)),
    ],
    subscriptions: [
      {
        name: "Streamflix",
        amount_cents: 1549,
        charges_every: "monthly",
        next_charge_on: day(28),
        trial_ends_on: null,
        cancel_note: "Sign in at Streamflix → Account → Cancel membership.",
        is_added_by_hand: false,
        is_sample: true,
      },
      {
        name: "FitLoop gym app",
        amount_cents: 999,
        charges_every: "monthly",
        next_charge_on: day(2),
        trial_ends_on: day(2),
        cancel_note: "Open FitLoop → Profile → Subscription → Cancel trial.",
        is_added_by_hand: false,
        is_sample: true,
      },
      {
        name: "CloudBox storage",
        amount_cents: 2999,
        charges_every: "yearly",
        next_charge_on: day(40),
        trial_ends_on: null,
        cancel_note: "Go to CloudBox settings → Plan → Turn off auto-renew.",
        is_added_by_hand: false,
        is_sample: true,
      },
    ],
    wishlistItems: [
      {
        name: "Noise-cancelling headphones",
        price_cents: 12900,
        waiting_days: 3,
        added_on: day(-4),
        is_decided: false,
        is_sample: true,
      },
    ],
  };
}

function bill(name: string, amountCents: number, dueOn: string): SampleBill {
  return {
    name,
    amount_cents: amountCents,
    due_on: dueOn,
    repeats: "monthly",
    due_day: dayOfMonth(dueOn),
    found_name: name,
    is_confirmed: true,
    is_added_by_hand: false,
    is_sample: true,
  };
}
