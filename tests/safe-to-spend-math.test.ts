import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween, repeatDate } from "@/lib/dates";
import { formatCents } from "@/lib/money/format";
import {
  calculateSafeToSpend,
  type Bill,
  type MoneySetup,
  type SafeToSpendInput,
  type Subscription,
  type Transaction,
} from "@/lib/safe-to-spend/calculate";
import { describeDaysLeft, describeShortfall, displaySafeAmount } from "@/lib/safe-to-spend/display";
import { buildSampleData } from "@/lib/sample-data/build";

const TODAY = "2026-12-21";
const NOON = "2026-12-21T18:00:00Z";

const setup = (changes: Partial<MoneySetup> = {}): MoneySetup => ({
  balanceCents: 100_000,
  balanceAsOf: TODAY,
  balanceSetAt: NOON,
  nextPayday: addDays(TODAY, 10),
  payFrequency: "every_2_weeks",
  savingsCents: 0,
  isSample: false,
  ...changes,
});
const spent = (changes: Partial<Transaction> = {}): Transaction => ({
  happenedOn: TODAY,
  addedAt: "2026-12-21T20:00:00Z",
  amountCents: 1_000,
  description: "Corner Café",
  direction: "out",
  ...changes,
});
const bill = (changes: Partial<Bill> = {}): Bill => ({
  name: "Hello Mobile",
  amountCents: 4_500,
  dueOn: addDays(TODAY, 2),
  repeats: "monthly",
  dueDay: null,
  isConfirmed: true,
  isPaid: false,
  isDismissed: false,
  ...changes,
});
const subscription = (changes: Partial<Subscription> = {}): Subscription => ({
  name: "Streamflix",
  amountCents: 1_500,
  nextChargeOn: addDays(TODAY, 2),
  chargesEvery: "monthly",
  isDismissed: false,
  ...changes,
});

function work(changes: Partial<SafeToSpendInput> = {}) {
  return calculateSafeToSpend({
    today: TODAY,
    setup: setup(),
    transactions: [],
    bills: [],
    subscriptions: [],
    ...changes,
  });
}
/** The until-payday amount, when a number is expected. */
function amount(changes: Partial<SafeToSpendInput> = {}) {
  const result = work(changes);
  if (result.status !== "ready") throw new Error(`Expected a number, got ${result.reason}`);
  return result.untilPaydayCents;
}

describe("the sample data's number", () => {
  it("is $1,135.01 until payday and $126.11 per day", () => {
    const sample = buildSampleData(TODAY);
    const result = work({
      setup: setup({
        balanceCents: sample.moneySetup.balance_today_cents,
        nextPayday: sample.moneySetup.next_payday,
        savingsCents: sample.moneySetup.savings_per_period_cents,
      }),
      transactions: sample.transactions.map((t) => ({
        happenedOn: t.happened_on,
        addedAt: NOON,
        amountCents: t.amount_cents,
        description: t.description,
        direction: t.direction,
      })),
      bills: sample.bills.map((b) =>
        bill({ name: b.name, amountCents: b.amount_cents, dueOn: b.due_on, repeats: b.repeats }),
      ),
      subscriptions: sample.subscriptions.map((s) =>
        subscription({
          name: s.name,
          amountCents: s.amount_cents,
          nextChargeOn: s.next_charge_on,
          chargesEvery: s.charges_every,
        }),
      ),
    });

    expect(result).toMatchObject({ status: "ready", untilPaydayCents: 113_501, perDayCents: 12_611 });
    if (result.status === "ready") {
      expect(result.steps.charges.map((c) => c.name)).toEqual(["Hello Mobile", "FitLoop gym app"]);
    }
  });
});

describe("not sure yet", () => {
  it.each([
    ["nothing is set up", null, "no_balance"],
    ["the balance is missing", setup({ balanceCents: null, balanceAsOf: null }), "no_balance"],
    ["the payday is missing", setup({ nextPayday: null }), "no_payday"],
    ["how often is missing", setup({ payFrequency: null }), "no_payday"],
  ])("when %s", (_name, money, reason) => {
    expect(work({ setup: money })).toEqual({ status: "unsure", reason });
  });

  it("treats a $0 balance as a real answer", () => {
    expect(amount({ setup: setup({ balanceCents: 0 }) })).toBe(0);
  });
});

describe("paydays", () => {
  const daysLeft = (nextPayday: string) => {
    const result = work({ setup: setup({ nextPayday }) });
    return result.status === "ready" ? result.steps.daysLeft : result.reason;
  };

  it("counts days from today, with at least 1", () => {
    expect(daysLeft(addDays(TODAY, 10))).toBe(10);
    expect(daysLeft(addDays(TODAY, 1))).toBe(1);
    expect(daysLeft(TODAY)).toBe(1);
  });

  it("shows the same number in both views when payday is today or tomorrow", () => {
    for (const nextPayday of [TODAY, addDays(TODAY, 1)]) {
      const result = work({ setup: setup({ nextPayday }) });
      expect(result).toMatchObject({ untilPaydayCents: 100_000, perDayCents: 100_000 });
    }
  });

  it("rounds per day down to the cent", () => {
    const result = work({ setup: setup({ balanceCents: 100, nextPayday: addDays(TODAY, 3) }) });
    expect(result).toMatchObject({ perDayCents: 33 });
  });

  it("isn't sure when a payday came after the balance was typed", () => {
    const money = setup({ balanceAsOf: "2026-12-11", nextPayday: "2026-12-20" });
    expect(work({ setup: money })).toEqual({
      status: "unsure",
      reason: "payday_passed",
      payday: "2026-12-20",
    });
  });

  it("works out the next payday itself once the balance is fresh", () => {
    const result = work({ setup: setup({ nextPayday: "2026-12-20" }) });
    expect(result).toMatchObject({ status: "ready", steps: { payday: "2027-01-03", daysLeft: 13 } });
  });

  it("names the latest missed payday when several have passed", () => {
    const money = setup({ balanceAsOf: "2026-12-01", nextPayday: "2026-12-04", payFrequency: "weekly" });
    expect(work({ setup: money })).toMatchObject({ reason: "payday_passed", payday: "2026-12-18" });
  });
});

describe("transactions change the number (task 1.2.3)", () => {
  it("goes down after adding money out, and up after adding money in", () => {
    expect(amount({ transactions: [spent()] })).toBe(99_000);
    expect(amount({ transactions: [spent({ direction: "in" })] })).toBe(101_000);
  });

  it("follows an edit, and goes back when the entry is deleted", () => {
    expect(amount({ transactions: [spent({ amountCents: 2_500 })] })).toBe(97_500);
    expect(amount({ transactions: [] })).toBe(100_000);
  });

  it("on the balance's own day, counts only entries added after it was typed", () => {
    expect(amount({ transactions: [spent({ addedAt: "2026-12-21T15:00:00Z" })] })).toBe(100_000);
    expect(amount({ transactions: [spent({ addedAt: NOON })] })).toBe(100_000);
    expect(amount({ transactions: [spent({ addedAt: "2026-12-21T18:00:01Z" })] })).toBe(99_000);
  });

  it("ignores older days (already in the balance) and future days", () => {
    expect(amount({ transactions: [spent({ happenedOn: addDays(TODAY, -1) })] })).toBe(100_000);
    expect(amount({ transactions: [spent({ happenedOn: addDays(TODAY, 1) })] })).toBe(100_000);
  });
});

describe("bills", () => {
  it("counts one due before payday, but not one due on or after payday", () => {
    expect(amount({ bills: [bill({ dueOn: addDays(TODAY, 9) })] })).toBe(95_500);
    expect(amount({ bills: [bill({ dueOn: addDays(TODAY, 10) })] })).toBe(100_000);
  });

  it("counts one due today, even when payday is also today", () => {
    expect(amount({ setup: setup({ nextPayday: TODAY }), bills: [bill({ dueOn: TODAY })] })).toBe(95_500);
  });

  it("counts a weekly bill each time it comes up", () => {
    expect(amount({ bills: [bill({ repeats: "weekly" })] })).toBe(91_000);
  });

  it("ignores bills that are dismissed or not confirmed", () => {
    expect(amount({ bills: [bill({ isDismissed: true }), bill({ isConfirmed: false })] })).toBe(100_000);
  });

  it("stops counting a paid one, but still counts its next date", () => {
    expect(amount({ bills: [bill({ isPaid: true })] })).toBe(100_000);
    expect(amount({ bills: [bill({ isPaid: true, repeats: "weekly" })] })).toBe(95_500);
  });

  it("Paid plus its matching transaction lowers the number once", () => {
    const before = amount({ bills: [bill()] });
    const after = amount({
      bills: [bill({ isPaid: true })],
      transactions: [spent({ description: "Hello Mobile", amountCents: 4_500 })],
    });
    expect(after).toBe(before);
  });
});

describe("overdue bills (decided Dec 21, 2026)", () => {
  const overdue = bill({ dueOn: addDays(TODAY, -5) });

  it("keeps an unpaid one until it's paid or dismissed", () => {
    expect(amount({ bills: [overdue] })).toBe(95_500);
    expect(amount({ bills: [{ ...overdue, isPaid: true }] })).toBe(100_000);
    expect(amount({ bills: [{ ...overdue, isDismissed: true }] })).toBe(100_000);
  });

  it("typing a new balance doesn't remove it", () => {
    const olderBalance = setup({ balanceAsOf: addDays(TODAY, -8) });
    expect(amount({ setup: olderBalance, bills: [overdue] })).toBe(95_500);
    expect(amount({ setup: setup({ balanceAsOf: TODAY }), bills: [overdue] })).toBe(95_500);
  });

  it("marks it as overdue in the steps", () => {
    expect(work({ bills: [overdue] })).toMatchObject({ steps: { charges: [{ isOverdue: true }] } });
  });
});

describe("subscriptions", () => {
  it("counts one that charges before payday", () => {
    expect(amount({ subscriptions: [subscription()] })).toBe(98_500);
    expect(amount({ subscriptions: [subscription({ isDismissed: true })] })).toBe(100_000);
  });

  it("counts one that's also in the bills list only once, even when the bill is paid", () => {
    const both = { subscriptions: [subscription({ name: " streamflix " })] };
    const asBill = bill({ name: "Streamflix", amountCents: 1_500 });
    expect(amount({ ...both, bills: [asBill] })).toBe(98_500);
    expect(amount({ ...both, bills: [{ ...asBill, isPaid: true }] })).toBe(100_000);
  });

  it("isn't subtracted again once its payment is typed in", () => {
    const today = subscription({ nextChargeOn: TODAY });
    const payment = spent({ description: "Streamflix", amountCents: 1_500 });
    expect(amount({ subscriptions: [today], transactions: [payment] })).toBe(98_500);
  });

  it("keeps a passed charge until a newer balance includes it", () => {
    const passed = subscription({ nextChargeOn: addDays(TODAY, -2) });
    expect(amount({ setup: setup({ balanceAsOf: addDays(TODAY, -4) }), subscriptions: [passed] })).toBe(98_500);
    expect(amount({ subscriptions: [passed] })).toBe(100_000);
  });
});

describe("savings and below zero", () => {
  it("sets savings aside once per pay period", () => {
    expect(amount({ setup: setup({ savingsCents: 5_000 }) })).toBe(95_000);
  });

  it("keeps the real below-zero amount for the slip rule (5.1), but shows $0.00", () => {
    const result = work({ setup: setup({ balanceCents: 2_500 }), bills: [bill()] });
    expect(result).toMatchObject({ status: "ready", untilPaydayCents: -2_000, perDayCents: -200 });
    expect(displaySafeAmount(-2_000)).toBe("$0.00");
    expect(describeShortfall(-2_000)).toBe(
      "Your bills and savings need $20.00 more than you have right now. That happens.",
    );
  });

  it("doesn't blame bills when there aren't any", () => {
    expect(describeShortfall(-3_500, false)).toBe(
      "Your account is $35.00 below zero right now. That happens.",
    );
  });

  it("says nothing extra at exactly zero or above", () => {
    expect(describeShortfall(0)).toBeNull();
    expect(displaySafeAmount(0)).toBe("$0.00");
  });
});

describe("dates and words", () => {
  it("handles short months, always counting from the first date", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(repeatDate("2027-01-31", "monthly", 2)).toBe("2027-03-31");
    expect(repeatDate("2028-02-29", "yearly", 1)).toBe("2029-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });

  it("counts days across a clock change and a new year", () => {
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("formats money and days left", () => {
    expect(formatCents(124_050)).toBe("$1,240.50");
    expect(formatCents(-3_500)).toBe("−$35.00");
    expect(describeDaysLeft(9, false)).toBe("9 days left");
    expect(describeDaysLeft(1, false)).toBe("1 day left");
    expect(describeDaysLeft(1, true)).toBe("Payday is today");
  });
});
